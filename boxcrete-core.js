/* MixOra CMD — BOxCrete strength model (browser port).
   Source: github.com/facebookresearch/SustainableConcrete (docs/gp.mjs, docs/gp_v2_fast.mjs,
   docs/feature_registry.mjs), Copyright (c) Meta Platforms, Inc. and affiliates.
   Licensed under the MIT License — see THIRD-PARTY-NOTICES.txt.
   Bundled as a classic script (imports/exports stripped, WASM BLAS removed). No edits to the maths. */
(function () {
"use strict";
// Copyright (c) Meta Platforms, Inc. and affiliates.
// All rights reserved.
//
// This source code is licensed under the MIT license found in the
// LICENSE file in the root directory of this source tree.

/**
 * Engineered-feature registry for the strength GP.
 *
 * Each feature is computed from the RAW 10-dim composition vector
 * [Cement, Fly Ash, Slag, Water, HRWR, Fine, Coarse, Source, Temp, Time].
 * The same offsets (+1.0, +1e-3, +1e-4) used by the Python builders
 * apply here to match the GP's training-time numerical conditioning.
 *
 * Two callers consume this:
 *   - gp.mjs's `transformInput` (general path, uses `appendFeatures`)
 *   - gp_v2_fast.mjs's batched curve predictor (which inlines for speed,
 *     so it imports `FEATURE_FNS` and walks the names array directly).
 *
 * Adding a new feature: add it to `FEATURE_FNS`. The strength.json's
 * `engineered_feature_names` field is the source of truth for which
 * features are active in the deployed model.
 */

// Helper accessors for the raw composition vector.
const I_CEMENT = 0, I_FLYASH = 1, I_SLAG = 2, I_WATER = 3;
const I_HRWR = 4, I_FINE = 5, I_COARSE = 6;
// I_SOURCE = 7 (not a feature)
const I_TEMP = 8, I_TIME = 9;

/**
 * Map: feature_name → (xRaw: number[10]) → number.
 *
 * Source-of-truth: the V2 deployed builders in
 * `boxcrete/features.py::FEATURE_BUILDERS` (the 7 names in
 * `engineered_feature_names`). The deployed model consumes the
 * names it advertises in `engineered_feature_names`; additional
 * builders below (e.g., `wb_ratio`, `wc_ratio`) are kept for
 * forward-compat with any future strength.json that ships a non-
 * default `engineered_feature_names` list — the explorer would
 * resolve those names without a redeploy. Where Python uses
 * `x[..., _IDX["water"]:_IDX["water"]+1]`, we read `xRaw[I_WATER]`.
 */
const FEATURE_FNS = {
  wb_ratio: (x) => x[I_WATER] / (x[I_CEMENT] + x[I_FLYASH] + x[I_SLAG] + 1.0),
  scm_frac: (x) => (x[I_FLYASH] + x[I_SLAG]) / (x[I_CEMENT] + x[I_FLYASH] + x[I_SLAG] + 1.0),
  hrwr_binder: (x) => x[I_HRWR] / (x[I_CEMENT] + x[I_FLYASH] + x[I_SLAG] + 1.0),
  log_hrwr_binder: (x) => Math.log(x[I_HRWR] / (x[I_CEMENT] + x[I_FLYASH] + x[I_SLAG] + 1.0) + 1e-4),
  wc_ratio: (x) => x[I_WATER] / (x[I_CEMENT] + 1.0),
  log_wc_ratio: (x) => Math.log(x[I_WATER] / (x[I_CEMENT] + 1.0) + 1e-3),
  coarse_fine: (x) => x[I_COARSE] / (x[I_FINE] + 1.0),
  log_coarse_fine: (x) => Math.log(x[I_COARSE] / (x[I_FINE] + 1.0) + 1e-3),
  agg_paste: (x) => (x[I_FINE] + x[I_COARSE]) /
    (x[I_CEMENT] + x[I_FLYASH] + x[I_SLAG] + x[I_WATER] + 1.0),
  log_agg_paste: (x) => Math.log(
    (x[I_FINE] + x[I_COARSE]) /
    (x[I_CEMENT] + x[I_FLYASH] + x[I_SLAG] + x[I_WATER] + 1.0) + 1e-3,
  ),
  maturity_robust: (x) => Math.max(0, x[I_TEMP] + 10.0) * x[I_TIME],
  log_maturity_robust: (x) => Math.log(Math.max(0, x[I_TEMP] + 10.0) * x[I_TIME] + 1.0),
};

/**
 * Append features to a raw input. Returns a NEW array of length
 * `xRaw.length + names.length`.
 */
function appendFeatures(xRaw, names) {
  const out = new Array(xRaw.length + names.length);
  for (let i = 0; i < xRaw.length; i++) out[i] = xRaw[i];
  for (let k = 0; k < names.length; k++) {
    const fn = FEATURE_FNS[names[k]];
    if (!fn) {
      throw new Error(`Unknown engineered feature: '${names[k]}'. Add it to docs/feature_registry.mjs.`);
    }
    out[xRaw.length + k] = fn(xRaw);
  }
  return out;
}

// Copyright (c) Meta Platforms, Inc. and affiliates.
// All rights reserved.
//
// This source code is licensed under the MIT license found in the
// LICENSE file in the root directory of this source tree.

/**
 * Schema-v2 batched curve prediction with WASM-accelerated variance solve.
 *
 * Strategy:
 *   1. For each test time, build the post-transform 17-dim test point
 *      (engineered features via feature_registry → log10 on time → normalize).
 *   2. Build the kernel matrix K_test_train of shape [n, nTimes] in JS
 *      with the multi-Matern + RBF + gating math inlined for the JIT.
 *   3. Mean: K_test_train.T @ alpha (one nested loop, fused with kernel build).
 *   4. Variance: WASM dtrsm L V = K_test_train (one BLAS call), then
 *      variance[i] = k(x*, x*) - ||V[:, i]||² via WASM col_norms_sq.
 *
 * Callers that only need the mean (the explorer's dashed preview curve and
 * the scatter position marker, neither of which renders an uncertainty band)
 * pass ``{ meanOnly: true }``. That skips step 4 entirely along with the
 * ``[n x nTimes]`` K allocation, since the mean is already accumulated during
 * the kernel build. Measured at n=670, nTimes=48: 6.1 ms -> 2.8 ms, with
 * bit-identical means.
 *
 * Cost (n=647, nTimes=64, d_aug=17):
 *   - Kernel matrix build: ~4 M FLOPS, ~5 ms in JS.
 *   - WASM dtrsm + col_norms_sq: ~30 M FLOPS, ~5 ms with SIMD.
 *   - Total: ~10 ms for the full curve.
 */


const SQRT5 = 2.23606797749979;

function predictStrengthCurveV2(
  composition,
  times,
  params,
  // Optional WASM handle from gp.mjs's initWASM. Pass nulls to use JS fallback.
  wasmCtx,
  // { meanOnly } - skip the variance solve and return `variances: null`.
  opts,
) {
  const meanOnly = !!(opts && opts.meanOnly);
  const n = params.n_train;
  const dAug = params.d_aug;
  const nTimes = times.length;

  const blindActiveDims = params.matern_blind.active_dims;
  const blindLS = params.matern_blind.lengthscales;
  const blindOS = params.matern_blind.outputscale;
  const specificActiveDims = params.matern_specific.active_dims;
  const specificLS = params.matern_specific.lengthscales;
  const specificOS = params.matern_specific.outputscale;
  // Schema-v3 Hamming task factor (see gp.mjs::hammingSourceFactor). The
  // specific Matern excludes the source dim; a multiplicative factor of
  // `source_correlation` applies when the two rows are different classes.
  const isHamming = params.matern_specific.source_kernel_kind === "hamming";
  const srcCorr = params.matern_specific.source_correlation;
  const srcDim = params.source_dim_raw;
  const rbfTimeIdx = params.rbf_time.active_dims[0];
  const rbfLS = params.rbf_time.lengthscale;
  const rbfOS = params.rbf_time.outputscale;
  const gateTau = params.gate_tau;
  const timeDimAug = params.time_dim_aug;
  const yMax = params.y_max;
  const normLo = params.normalize_lower;
  const normHi = params.normalize_upper;
  const logTimeOffset = params.log_time_offset || 1.0;
  const X_flat = params.X_train_flat;
  const alpha = params.alpha_f64;
  const L_flat = params.L_flat;

  const nBlindDims = blindActiveDims.length;
  const nSpecificDims = specificActiveDims.length;

  // Precompute h(t_train) for all training rows once, cached on params.
  if (!params._hTrain) {
    const hTrain = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const t = X_flat[i * dAug + timeDimAug];
      hTrain[i] = 1.0 - Math.exp(-Math.max(0.0, t) / gateTau);
    }
    params._hTrain = hTrain;
  }
  const hTrain = params._hTrain;

  // Build post-transform test inputs: [nTimes × dAug] row-major.
  const testX = new Float64Array(nTimes * dAug);
  const hTest = new Float64Array(nTimes);
  // Separate gate evaluation for the *noise* term, in case a future
  // variant detunes ``noise_gate_tau`` from the kernel ``gate_tau``.
  // Today both are 0.05 so ``hTestNoise`` is numerically identical to
  // ``hTest`` — keeping them separate avoids a silent disagreement with
  // ``gp.mjs::predictStrength`` (which already routes the noise term
  // through ``noise_gate_tau`` independently).
  const noiseGateTau = params.noise_gate_tau ?? gateTau;
  const hTestNoise = noiseGateTau === gateTau
    ? hTest // alias when the two gates agree (today's case)
    : new Float64Array(nTimes);
  // Build testX rows (each is the 17-dim post-transform vector for one timestep).
  const featNames = params.engineered_feature_names;
  const dRaw = params.d_in || 10;
  const timeDimRaw = params.time_dim_raw ?? 9;
  const xRawScratch = new Float64Array(dRaw);
  // Pre-fill the constant raw dims (composition values don't change across times).
  for (let k = 0; k < dRaw; k++) xRawScratch[k] = composition[k] ?? 0;
  for (let ti = 0; ti < nTimes; ti++) {
    // Step 1: append engineered features using RAW input (before log on time).
    const tRaw = times[ti];
    xRawScratch[timeDimRaw] = tRaw;
    const augPostFeatures = appendFeatures(xRawScratch, featNames);

    // Step 2+3: log_offset + log10 on time (in the augmented input).
    const tLog = Math.log10(tRaw + logTimeOffset);
    augPostFeatures[timeDimRaw] = tLog;

    // Step 4: normalize all dims to [0, 1]. (For the time slot, JSON has
    // bounds [0, 1] so this is a no-op — matches Python's
    // skip_time_in_normalize=True.)
    const off = ti * dAug;
    for (let k = 0; k < dAug; k++) {
      testX[off + k] = (augPostFeatures[k] - normLo[k]) / (normHi[k] - normLo[k]);
    }

    const tPost = testX[off + timeDimAug];
    hTest[ti] = 1.0 - Math.exp(-Math.max(0.0, tPost) / gateTau);
    if (hTestNoise !== hTest) {
      hTestNoise[ti] = 1.0 - Math.exp(-Math.max(0.0, tPost) / noiseGateTau);
    }
  }

  // Determine WASM availability. Caller passes wasmCtx if available.
  // ``meanOnly`` needs no K matrix at all: the mean is accumulated inline
  // below, so we neither allocate nor fill it.
  const useWasm = !meanOnly && wasmCtx && wasmCtx.wasm && wasmCtx.wasmN === n;
  let K_buf = null;   // Float64Array view into K matrix (column-major [n, nTimes])
  let K_wasm_ptr = 0;
  if (!meanOnly) {
    if (useWasm) {
      K_wasm_ptr = wasmCtx.wasm._malloc(n * nTimes * 8);
      K_buf = new Float64Array(wasmCtx.wasm.HEAPF64.buffer, K_wasm_ptr, n * nTimes);
    } else {
      K_buf = new Float64Array(n * nTimes);
    }
  }

  const means = new Float64Array(nTimes);
  const kSelfPerTime = new Float64Array(nTimes);

  // Build K (column-major: K[i, j] is at K_buf[j*n + i]) and accumulate mean.
  for (let j = 0; j < nTimes; j++) {
    const xOff = j * dAug;
    const colOff = j * n;
    const hT = hTest[j];
    let mean = 0;

    for (let i = 0; i < n; i++) {
      const rowOff = i * dAug;

      // M_blind
      let r2 = 0;
      for (let k = 0; k < nBlindDims; k++) {
        const dim = blindActiveDims[k];
        const dd = (testX[xOff + dim] - X_flat[rowOff + dim]) / blindLS[k];
        r2 += dd * dd;
      }
      let r = Math.sqrt(r2);
      let s5r = SQRT5 * r;
      const kBlind = blindOS * (1 + s5r + (5 * r2) / 3) * Math.exp(-s5r);

      // M_specific
      r2 = 0;
      for (let k = 0; k < nSpecificDims; k++) {
        const dim = specificActiveDims[k];
        const dd = (testX[xOff + dim] - X_flat[rowOff + dim]) / specificLS[k];
        r2 += dd * dd;
      }
      r = Math.sqrt(r2);
      s5r = SQRT5 * r;
      let kSpecific = specificOS * (1 + s5r + (5 * r2) / 3) * Math.exp(-s5r);
      if (isHamming && testX[xOff + srcDim] !== X_flat[rowOff + srcDim]) {
        kSpecific *= srcCorr;
      }

      // RBF on time
      const dt = (testX[xOff + rbfTimeIdx] - X_flat[rowOff + rbfTimeIdx]) / rbfLS;
      const kRbf = rbfOS * Math.exp(-0.5 * dt * dt);

      const kVal = (kBlind + kSpecific + kRbf) * hT * hTrain[i];
      if (!meanOnly) K_buf[colOff + i] = kVal;
      mean += kVal * alpha[i];
    }

    means[j] = mean * yMax;

    // k(x*, x*) for the variance computation: at self, all squared distances
    // are 0 → matern52 = outputscale. Time RBF self = rbfOS. Total pre-gate
    // self-kernel = blindOS + specificOS + rbfOS. Multiply by h(t_test)² for
    // the gated self-kernel.
    if (!meanOnly) kSelfPerTime[j] = (blindOS + specificOS + rbfOS) * hT * hT;
  }

  if (meanOnly) return { means, variances: null };

  // Variance: solve L V = K, then variance[j] = k_self[j] - ||V[:, j]||².
  const variances = new Float64Array(nTimes);
  const noiseKind = params.noise_kind || "global";
  const noiseScalar = params.noise || 0.0;
  if (useWasm && wasmCtx.ptrL) {
    // V is in-place: WASM _dtrsm_lower transforms K_buf into V.
    wasmCtx.wasm._dtrsm_lower(n, nTimes, wasmCtx.ptrL, K_wasm_ptr);
    // Compute column norms via WASM.
    wasmCtx.wasm._col_norms_sq_f64(n, nTimes, K_wasm_ptr, wasmCtx.ptrNorms);
    const normsView = new Float64Array(
      wasmCtx.wasm.HEAPF64.buffer,
      wasmCtx.ptrNorms,
      nTimes,
    );
    for (let j = 0; j < nTimes; j++) {
      let sigVar = Math.max(0, kSelfPerTime[j] - normsView[j]);
      if (noiseKind === "gated") {
        // h(t_test_j) is hTestNoise[j]; noise scales as h(t)² * σ²_n.
        sigVar += hTestNoise[j] * hTestNoise[j] * noiseScalar;
      }
      variances[j] = sigVar * yMax * yMax;
    }
    wasmCtx.wasm._free(K_wasm_ptr);
  } else {
    // JS fallback: per-column triangular solve (forward substitution).
    const v = new Float64Array(n);
    for (let j = 0; j < nTimes; j++) {
      const colOff = j * n;
      // Forward solve L v = K[:, j]
      for (let i = 0; i < n; i++) {
        let s = K_buf[colOff + i];
        const rowOff = i * n;
        for (let kk = 0; kk < i; kk++) s -= L_flat[rowOff + kk] * v[kk];
        v[i] = s / L_flat[rowOff + i];
      }
      let vNormSq = 0;
      for (let i = 0; i < n; i++) vNormSq += v[i] * v[i];
      let sigVar = Math.max(0, kSelfPerTime[j] - vNormSq);
      if (noiseKind === "gated") {
        sigVar += hTestNoise[j] * hTestNoise[j] * noiseScalar;
      }
      variances[j] = sigVar * yMax * yMax;
    }
  }

  return { means, variances };
}

// Copyright (c) Meta Platforms, Inc. and affiliates.
// All rights reserved.
//
// This source code is licensed under the MIT license found in the
// LICENSE file in the root directory of this source tree.

// GP inference library for BOxCrete interactive demo.
// Implements Matérn 5/2 + RBF additive kernel, input transforms,
// and exact GP posterior (mean + variance).
// Optionally uses WASM SIMD for accelerated variance computation.



// --- WASM BLAS state (initialized asynchronously) ---
let _wasm = null;
let _wasmN = 0;     // matrix size stored in WASM
let _wasmD = 0;     // input dimensionality
// Persistent WASM memory pointers (allocated once, reused every frame)
let _ptrL = 0;      // L matrix (n×n, F64)
let _ptrX = 0;      // X_train (n×d, F64) — stored for reference
let _ptrNorms = 0;  // norms output buffer (max_nrhs, F64)
const _MAX_NRHS = 256;

/**
 * Initialize WASM BLAS for accelerated GP inference.
 * Allocates persistent WASM-resident buffers and copies the rebuilt
 * Cholesky factor `L` (from `initStrengthModel`) into them. `alpha`,
 * `X_train`, and lengthscales remain JS-side typed arrays and are
 * passed by pointer to BLAS calls per request. Call after
 * initStrengthModel(). Falls back gracefully if unavailable.
 * @param {object} params - Model params
 * @returns {Promise<boolean>} true if WASM loaded
 */
async function initWASM(params) { return false; }

/** @returns {boolean} Whether WASM acceleration is active */
function isWASMReady() { return _wasm !== null; }

/**
 * Matérn 5/2 kernel with ARD lengthscales.
 * k(x1, x2) = outputscale * (1 + √5r + 5r²/3) * exp(-√5r)
 * where r = sqrt(Σᵢ ((x1ᵢ - x2ᵢ)/lᵢ)²)
 */
function matern52(x1, x2, lengthscales, outputscale) {
  let r2 = 0;
  for (let i = 0; i < x1.length; i++) {
    const d = (x1[i] - x2[i]) / lengthscales[i];
    r2 += d * d;
  }
  const r = Math.sqrt(r2);
  const sqrt5r = Math.sqrt(5) * r;
  return outputscale * (1 + sqrt5r + (5 * r2) / 3) * Math.exp(-sqrt5r);
}

/**
 * RBF (squared exponential) kernel on a single dimension.
 * k(t1, t2) = outputscale * exp(-0.5 * ((t1-t2)/l)²)
 */
function rbf(t1, t2, lengthscale, outputscale) {
  const d = (t1 - t2) / lengthscale;
  return outputscale * Math.exp(-0.5 * d * d);
}

/**
 * Matern-5/2 kernel restricted to a subset of input dims.
 * Used for the "blind" component of the multi-Matern kernel — it
 * operates on all dims EXCEPT the source dim, so the kernel is
 * source-agnostic.
 *
 * @param x1, x2 - full input vectors (length d_aug)
 * @param activeDims - array of dim indices to include (e.g. all except source)
 * @param lengthscales - per-active-dim lengthscales (length matches activeDims)
 * @param outputscale - kernel outputscale
 */
function matern52ActiveDims(x1, x2, activeDims, lengthscales, outputscale) {
  let r2 = 0;
  for (let k = 0; k < activeDims.length; k++) {
    const i = activeDims[k];
    const d = (x1[i] - x2[i]) / lengthscales[k];
    r2 += d * d;
  }
  const r = Math.sqrt(r2);
  const sqrt5r = Math.sqrt(5) * r;
  return outputscale * (1 + sqrt5r + (5 * r2) / 3) * Math.exp(-sqrt5r);
}

/**
 * Time gate: h(t) = 1 - exp(-t / tau).
 * Applied multiplicatively to the kernel: K_gated(x1, x2) = h(t1) * K(x1, x2) * h(t2).
 * This makes the prior covariance vanish at t = 0, structurally enforcing the
 * physics constraint f(x, 0) = 0 without anchor pseudo-observations.
 *
 * @param t - time value (post-input-transform; in [0, 1] roughly)
 * @param tau - gate timescale (default 0.05)
 */
function gateFunction(t, tau) {
  if (t < 0) t = 0;
  return 1.0 - Math.exp(-t / tau);
}

/**
 * Hamming task factor for the schema-v3 categorical source kernel.
 *
 * Production (source_kernel_kind="hamming"): the "specific" branch is
 * ScaleKernel(CategoricalKernel × Matern), where the Matern spans every
 * dim EXCEPT the source column and the CategoricalKernel contributes a
 * multiplicative factor k(s_i,s_j) = 1 if same class else `source_correlation`
 * (= exp(-1/ell)). For legacy/onehot schemas the factor is 1.0 (the source
 * dim is handled inside the specific Matern's continuous ARD distance).
 *
 * @returns {number} 1.0 or `source_correlation`.
 */
function hammingSourceFactor(x1, x2, params) {
  const ms = params.matern_specific;
  if (!ms || ms.source_kernel_kind !== "hamming") return 1.0;
  const s = params.source_dim_raw;
  return x1[s] === x2[s] ? 1.0 : ms.source_correlation;
}

/**
 * Combined kernel.
 *
 * Schema v1 (legacy): ScaleKernel(Matérn5/2) + ScaleKernel(RBF on time).
 * Schema v2 (V2 strength GP): time-gated multi-Matern.
 *   K_gated(x1, x2) = h(t1) * (M_blind + M_specific + RBF_time) * h(t2)
 * where:
 *   - M_blind:    matern52 over all dims EXCEPT the source dim
 *   - M_specific: matern52 over ALL dims (including source)
 *   - RBF_time:   rbf on the time dim
 *   - h(t) = 1 - exp(-t / tau) with tau = 0.05
 */
function kernel(x1, x2, params) {
  const timeDim = params.time_dim_aug;
  const blind = params.matern_blind;
  const specific = params.matern_specific;
  const rbfT = params.rbf_time;
  // Multi-Matern base
  let kBase = matern52ActiveDims(
    x1, x2, blind.active_dims, blind.lengthscales, blind.outputscale,
  );
  kBase += matern52ActiveDims(
    x1, x2, specific.active_dims, specific.lengthscales, specific.outputscale,
  ) * hammingSourceFactor(x1, x2, params);
  // RBF on time dim only
  const tIdx = rbfT.active_dims[0];
  kBase += rbf(x1[tIdx], x2[tIdx], rbfT.lengthscale, rbfT.outputscale);
  // Multiplicative time gate: kernel * h(t1) * h(t2). At t=0 the kernel
  // is exactly zero, enforcing f(x, 0) = 0 in the prior (and posterior).
  const h1 = gateFunction(x1[timeDim], params.gate_tau);
  const h2 = gateFunction(x2[timeDim], params.gate_tau);
  return kBase * h1 * h2;
}

/**
 * F5_alllog engineered features — see `feature_registry.mjs` for the
 * actual implementations. Order MUST match Python's
 * `_FEATURE_CONFIGS["F5_alllog"]` and `engineered_feature_names`
 * in the JSON.
 */

/**
 * Apply input transforms (matches Python `ChainedInputTransform`):
 *   1. derive (append 7 engineered features) — uses RAW values for ALL
 *      dims, including raw time. `log_maturity_robust = log((T+10)*t + 1)`.
 *   2. log_offset on time: `time += 1`.
 *   3. log10 on time: `time = log10(time)`.
 *   4. normalize all dims (with the time slot using identity bounds [0, 1]
 *      because Python's Normalize was built with `skip_time_in_normalize=True`).
 *
 * KEY: features see RAW time, NOT post-log time. The Python order is
 * derive → log_offset → log → normalize (kwargs to ChainedInputTransform).
 */
function transformInput(x, params) {
  const timeDim = params.time_dim_raw;  // 9
  // 1. Append features using RAW input (before any time transformation).
  //    Use the registry-driven appendFeatures which dispatches by name
  //    so the JS stays in sync with whatever feature set the deployed
  //    model was trained on (advertised via engineered_feature_names).
  const out = appendFeatures(x, params.engineered_feature_names);
  // 2. log_offset on time (now in the augmented input).
  out[timeDim] = out[timeDim] + (params.log_time_offset || 1.0);
  // 3. log10 on time.
  out[timeDim] = Math.log10(out[timeDim]);
  // 4. Normalize all dims to [0, 1] using stored bounds.
  for (let i = 0; i < out.length; i++) {
    const lo = params.normalize_lower[i];
    const hi = params.normalize_upper[i];
    out[i] = (out[i] - lo) / (hi - lo);
  }
  return out;
}

/**
 * Compute the 7 engineered F5_alllog features from the RAW 10-dim
 * composition vector (NOT post-log on time). Order MUST match Python's
 * `_FEATURE_CONFIGS["F5_alllog"]`:
 *   wb_ratio, scm_frac, log_hrwr_binder, log_wc_ratio,
 *   log_coarse_fine, log_agg_paste, log_maturity_robust
 *
 * The +1.0 / +1e-3 / +1e-4 offsets match Python's `_FEATURE_BUILDERS`.
 *
 * Engineered features are computed via the registry in
 * `feature_registry.mjs`; the deployed model declares its feature set
 * via `engineered_feature_names` in strength.json.
 */

/**
 * Compute kernel vector k(x*, X_train) for a single test point.
 */
function kernelVector(xStar, XTrain, params) {
  const n = XTrain.length;
  const kVec = new Array(n);
  for (let i = 0; i < n; i++) {
    kVec[i] = kernel(xStar, XTrain[i], params);
  }
  return kVec;
}

/**
 * Cholesky decomposition of a symmetric positive-definite matrix.
 * Returns lower triangular L such that A = L L^T.
 * @param {number[][]} A - Symmetric positive-definite matrix (n×n).
 * @returns {number[][]} Lower triangular factor L.
 */
function cholesky(A) {
  const n = A.length;
  const L = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let s = A[i][j];
      for (let k = 0; k < j; k++) {
        s -= L[i][k] * L[j][k];
      }
      L[i][j] = i === j ? Math.sqrt(s) : s / L[j][j];
    }
  }
  return L;
}

/**
 * Initialize a strength model: rebuild the training kernel matrix
 * `K_lik = K + σ²·I` from the kernel ingredients in `params`,
 * factor it via Cholesky, and solve `α = K_lik⁻¹ Y_train`. Call once on
 * page load.
 *
 * Note on the noise diagonal: we add the **bare scalar σ²**, not
 * `σ²·h(t)²`, exactly mirroring Python's posterior path (the V2
 * `GatedGaussianLikelihood` caches *raw* days in `_train_times`, and
 * `h(raw_t≥1 / 0.05)` saturates to ≈1.0 for the strength dataset, so
 * the gate is empirically a no-op on the training-data diagonal). The
 * kernel-side gate `h(t1)·k·h(t2)` IS still applied via `kernel(...)`
 * below — it's only the additional diagonal-noise gate that's skipped.
 *
 * Why we (re)compute these client-side instead of consuming a serialized
 * Cholesky factor: the Python and JS Cholesky implementations differ
 * subtly (jitter strategy, summation order), and pre-shipping `L` couples
 * the JS posterior to whichever Python backend happened to factor it.
 * That coupling caused a ~1e-3 relative variance drift between JS
 * inference and `test_vectors.json`. Rebuilding `K` here from the same
 * `kernel(x, x', params)` function the predictor uses, then running our
 * own Cholesky, makes both sides reach the same K from the same kernel
 * evaluations — drift is now bounded by FP-summation order (~ε·n ≈ 1e-13).
 *
 * Mutates params by adding `L_factor` (2D), `L_flat`, `alpha`, `alpha_f64`,
 * and `X_train_flat` fields used by the inference paths.
 * @param {object} params - Raw parameters from strength.json.
 */
function initStrengthModel(params) {
  if (params.schema_version !== 2 && params.schema_version !== 3) {
    throw new Error(
      "initStrengthModel: only schema_version=2 or 3 is supported. " +
      "The legacy v1 schema was retired in 2026-05-17."
    );
  }
  // Schema v3 categorical source kernels. The Hamming (CategoricalKernel)
  // production path is implemented below (see `kernel()` — the specific
  // Matern branch is multiplied by the Hamming task factor). IndexKernel /
  // learned-embedding source kernels remain unimplemented in the JS port.
  if (params.schema_version === 3) {
    const kind = params.matern_specific && params.matern_specific.source_kernel_kind;
    if (kind && kind !== "onehot" && kind !== "hamming") {
      throw new Error(
        "initStrengthModel: schema_version=3 with " +
        `source_kernel_kind=${JSON.stringify(kind)} is not implemented ` +
        "in the JS port (only 'onehot' and 'hamming' are supported)."
      );
    }
  }
  if (!Array.isArray(params.Y_train)) {
    throw new Error(
      "initStrengthModel: `Y_train` is missing from strength.json. " +
      "Re-run experiments/regenerate_strength_json.py and commit the " +
      "regenerated artifact."
    );
  }
  if (!Array.isArray(params.X_train) || params.X_train.length === 0) {
    throw new Error(
      "initStrengthModel: `X_train` is missing or empty in strength.json. " +
      "Re-run experiments/regenerate_strength_json.py and commit the " +
      "regenerated artifact."
    );
  }
  if (typeof params.n_train !== "number" || typeof params.d_aug !== "number") {
    throw new Error(
      "initStrengthModel: `n_train` / `d_aug` schema fields missing. " +
      "Re-run experiments/regenerate_strength_json.py and commit the " +
      "regenerated artifact."
    );
  }
  const n = params.n_train;
  const X = params.X_train;
  const d = params.d_aug;
  params.n = n;

  // Convert X_train to flat Float64Array for cache-friendly access.
  const X_flat = new Float64Array(n * d);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < d; j++) X_flat[i * d + j] = X[i][j];
  }
  params.X_train_flat = X_flat;

  // Build the noisy training kernel matrix K_lik = K + σ²·I.
  // K[i, j] uses the same time-gated multi-Matern + RBF-time kernel that
  // the predictor calls. The diagonal noise is the bare scalar σ², NOT
  // σ²·h(t_i)² — this mirrors Python's actual posterior path: the V2
  // model's GatedGaussianLikelihood stores raw-day train times in its
  // `_train_times` cache, and h(raw_t ≥ 1 day / 0.05) saturates to ≈1.0,
  // so the gate is a no-op on the training diagonal. Mirroring this
  // empirical behaviour is what makes the JS posterior match
  // `test_vectors.json` (which was generated by the same Python posterior
  // path). The kernel gate h(t_i)·k·h(t_j) IS still applied — that comes
  // from the `kernel(...)` call below — only the additional diagonal-noise
  // gate is skipped.
  const noise = params.noise;
  const K_lik = Array.from({ length: n }, () => new Array(n));
  for (let i = 0; i < n; i++) {
    K_lik[i][i] = kernel(X[i], X[i], params) + noise;
    for (let j = 0; j < i; j++) {
      const k_ij = kernel(X[i], X[j], params);
      K_lik[i][j] = k_ij;
      K_lik[j][i] = k_ij;
    }
  }

  // Cholesky factor: K_lik = L Lᵀ. The kernel is PSD by construction, so
  // a successful chol with no jitter is the expected path; we add a tiny
  // adaptive jitter only on numerical failure (matches BoTorch's
  // psd_safe_cholesky escalation strategy).
  let L_2d;
  try {
    L_2d = cholesky(K_lik);
    // Detect NaN/Inf in the diagonal — silent failure mode of naive chol.
    for (let i = 0; i < n; i++) {
      if (!Number.isFinite(L_2d[i][i]) || L_2d[i][i] <= 0) throw new Error("non-PSD");
    }
  } catch (_e) {
    // Escalating jitter, mirroring linear_operator's psd_safe_cholesky.
    // Snapshot the original diagonal so each attempt sets jitter from the
    // base matrix rather than accumulating it across attempts.
    const diag0 = new Array(n);
    for (let i = 0; i < n; i++) diag0[i] = K_lik[i][i];
    let jitter = 1e-8;
    for (let attempt = 0; attempt < 6; attempt++) {
      for (let i = 0; i < n; i++) K_lik[i][i] = diag0[i] + jitter;
      try {
        L_2d = cholesky(K_lik);
        let ok = true;
        for (let i = 0; i < n; i++) {
          if (!Number.isFinite(L_2d[i][i]) || L_2d[i][i] <= 0) { ok = false; break; }
        }
        if (ok) break;
      } catch (_e2) { /* fall through */ }
      jitter *= 10;
    }
    if (!L_2d) {
      throw new Error("initStrengthModel: Cholesky factorization failed even after jitter escalation.");
    }
  }

  // Solve L Lᵀ α = Y_train (forward then back substitution).
  const Y = params.Y_train;
  const z = solveTriangularLower(L_2d, Y);
  const alpha = new Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let s = z[i];
    for (let j = i + 1; j < n; j++) s -= L_2d[j][i] * alpha[j];
    alpha[i] = s / L_2d[i][i];
  }

  // Materialize on params in both nested-2D (legacy predict path) and
  // flat Float64Array (gp_v2_fast.mjs / WASM BLAS) forms.
  params.L_factor = L_2d;
  const L_flat = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) L_flat[i * n + j] = L_2d[i][j];
  }
  params.L_flat = L_flat;
  params.alpha = alpha;
  const alpha_f64 = new Float64Array(n);
  for (let i = 0; i < n; i++) alpha_f64[i] = alpha[i];
  params.alpha_f64 = alpha_f64;

  // Map v2 fields onto the legacy y_std / y_mean / prior_mean fields so
  // the existing predict* functions un-scale correctly:
  // - max-scale: Y_scaled = Y / y_max, so un-scale: mean * y_max + 0.
  // - ZeroMean: prior_mean = 0.
  params.y_std = params.y_max;
  params.y_mean = params.y_mean ?? 0.0;
  params.prior_mean = 0.0;
  // UI compatibility: ui.mjs computes display std as sqrt(var + noiseVar)
  // where noiseVar = params.noise_variance * y_std². The schema-v2
  // export stores the noise as `params.noise` (in scaled-output space);
  // alias it to `noise_variance` for the legacy UI code path.
  params.noise_variance = params.noise;
}

/**
 * Solve L z = b for z, where L is lower triangular (forward substitution).
 */
function solveTriangularLower(L, b) {
  const n = b.length;
  const z = new Array(n);
  for (let i = 0; i < n; i++) {
    let s = b[i];
    for (let j = 0; j < i; j++) {
      s -= L[i][j] * z[j];
    }
    z[i] = s / L[i][i];
  }
  return z;
}

/**
 * Predict strength (mean and variance) for a raw composition + time.
 *
 * The returned variance is the **total** predictive variance: the latent
 * f-variance ``kSelf − ‖L⁻¹ k_*‖²`` PLUS the gated aleatoric term
 * ``h(t)² · σ²``, in scaled-output (Y / y_max) space, then un-standardised
 * by ``y_max²`` to psi². Both this single-point predictor and
 * :func:`predictStrengthCurve` honour the same contract, advertised by
 * ``strength.json::variance_includes_aleatoric: true`` — UI consumers
 * MUST NOT add noise on top.
 *
 * @param {number[]} composition - Raw composition values (without time).
 * @param {number} time - Curing time in days.
 * @param {object} params - Model parameters from strength.json.
 * @returns {{mean: number, variance: number}} variance includes aleatoric.
 */
function predictStrength(composition, time, params) {
  // Build full input vector (composition + time)
  const x = [...composition, time];
  // Apply input transforms
  const xT = transformInput(x, params);

  // Fused mean + variance: compute kVec once
  const kVec = kernelVector(xT, params.X_train, params);

  let mean = params.prior_mean;
  for (let i = 0; i < kVec.length; i++) {
    mean += kVec[i] * params.alpha[i];
  }

  const kSelf = kernel(xT, xT, params);
  const v = solveTriangularLower(params.L_factor, kVec);
  let vNormSq = 0;
  for (let i = 0; i < v.length; i++) vNormSq += v[i] * v[i];
  let varStd = Math.max(0, kSelf - vNormSq);

  // Gated aleatoric: ``h(t_post)² · σ²`` in scaled-output space. Mirrors
  // ``predictStrengthCurveV2`` so single-point and batch paths return the
  // same total variance — see docstring above. Only applied when the
  // schema declares the gated-noise model (``noise_kind === "gated"``);
  // legacy / non-gated schemas read ``params.noise`` as a plain scalar
  // already added by the kernel-side noise term in those variants.
  if (params.noise_kind === "gated") {
    const tIdx = params.time_dim_aug;
    const h = gateFunction(xT[tIdx], params.noise_gate_tau ?? params.gate_tau);
    varStd += h * h * params.noise;
  }

  return {
    mean: mean * params.y_std + params.y_mean,
    variance: varStd * params.y_std * params.y_std,
  };
}

/**
 * Predict strength curve over a time range (optimized batch version).
 * Uses pre-computed L⁻¹ (flat Float64Array) for parallelizable variance,
 * flat X_train for cache locality, and typed alpha for fast dot products.
 * @param {number[]} composition - Raw composition values (without time).
 * @param {number[]} times - Array of time points.
 * @param {object} params - Model parameters from strength.json.
 * @returns {{means: number[], variances: number[]}}
 */
function predictStrengthCurve(composition, times, params) {
  // Delegates to the WASM-accelerated batched V2 path. This inlines the
  // kernel computation (no per-pair function-call overhead so the JIT
  // can vectorise), batches all `times` test points, and routes the
  // variance solve through the WASM dtrsm + col_norms_sq if available.
  return predictStrengthCurveV2(composition, times, params, {
    wasm: _wasm, wasmN: _wasmN, ptrL: _ptrL, ptrNorms: _ptrNorms,
  });
}

/**
 * Predict strength curve MEAN ONLY (no variance computed).
 *
 * Routes to the dedicated mean-only path in `predictStrengthCurveV2`, which
 * skips the Cholesky/dtrsm solve and the [n x nTimes] K allocation entirely.
 * The mean is accumulated during the kernel build, so it is bit-identical to
 * the full path -- only the discarded variance work is removed.
 *
 * Use for anything that renders no uncertainty band (the dashed preview curve
 * and the scatter position marker).
 */
function predictStrengthMeanOnly(composition, times, params) {
  return predictStrengthCurveV2(composition, times, params, {
    wasm: _wasm, wasmN: _wasmN, ptrL: _ptrL, ptrNorms: _ptrNorms,
  }, { meanOnly: true }).means;
}

/**
 * Predict GWP using the linear model.
 * mean = Σᵢ xᵢ * cᵢ (negated, as model stores -GWP)
 * variance = Σᵢ xᵢ² * σᵢ²
 * @param {number[]} composition - Raw composition values (without time).
 * @param {object} gwpParams - Model parameters from gwp.json.
 * @param {number} [materialSource=0] - Material source class index.
 * @returns {{mean: number, variance: number}}
 */
function predictGWP(composition, gwpParams, materialSource = 0) {
  const cls = String(materialSource);
  const coeffs = gwpParams.coefficients[cls];
  const means = coeffs.means;
  const variances = coeffs.variances;

  let mean = 0;
  let variance = 0;

  // If class-indexed, skip the class_dim column in dot product
  const classDim = gwpParams.class_dim;
  let ci = 0;
  for (let i = 0; i < composition.length; i++) {
    if (i === classDim) continue;
    mean += composition[i] * means[ci];
    variance += composition[i] * composition[i] * variances[ci];
    ci++;
  }

  return { mean, variance };
}

/**
 * Predict Cost using the linear model.
 * mean = Σᵢ xᵢ * cᵢ (negated, as model stores -Cost)
 * variance = Σᵢ xᵢ² * σᵢ²
 *
 * **Asymmetry vs predictGWP**: cost coefficients today are class-agnostic
 * (a single global ``{means, variances}`` pair, no ``class_dim`` field
 * in cost.json), so this function deliberately ignores the material
 * source class. ``predictGWP``, by contrast, indexes coefficients by
 * material-source class. If cost is ever retrained with class structure
 * — and cost.json grows a ``class_dim`` field — this function must be
 * updated symmetrically with predictGWP; the asymmetry is otherwise a
 * silent-fallback hazard.
 *
 * @param {number[]} composition - Raw composition values (without time).
 * @param {object} costParams - Model parameters (coefficients.means/variances).
 * @returns {{mean: number, variance: number}}
 */
function predictCost(composition, costParams) {
  if (costParams.class_dim !== undefined) {
    throw new Error(
      "predictCost: cost.json has a ``class_dim`` field but this implementation " +
      "is class-agnostic. Update predictCost to mirror predictGWP's class-indexed " +
      "lookup before shipping the new cost.json."
    );
  }
  const means = costParams.coefficients.means;
  const variances = costParams.coefficients.variances;

  let mean = 0;
  let variance = 0;

  for (let i = 0; i < means.length; i++) {
    mean += composition[i] * means[i];
    variance += composition[i] * composition[i] * variances[i];
  }

  return { mean, variance };
}

// Export kernel functions for testing

window.MXGP = {
  initStrengthModel: initStrengthModel,
  predictStrength: predictStrength,
  predictStrengthCurve: predictStrengthCurve,
  transformInput: transformInput,
  kernel: kernel
};
})();
