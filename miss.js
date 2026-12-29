/* SmartAttend: the maths behind /how-many-classes-can-i-miss/.
   Pure functions, no DOM, so the same code runs on the page and in a test. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SAMiss = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var EPS = 1e-9;

  function toNum(v) {
    if (v === null || v === undefined) return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var s = String(v).trim();
    if (s === '') return null;
    var n = Number(s);
    return isFinite(n) && n >= 0 ? n : null;
  }

  function round1(n) { return Math.round(n * 10) / 10; }

  function pctText(p) {
    var r = round1(p);
    return (r % 1 === 0 ? String(r) : r.toFixed(1)) + '%';
  }

  /* Largest number of the remaining classes you can miss and still finish at or above target.
     held     classes conducted so far
     attended classes attended so far
     left     classes still to be held this semester (0 allowed, null when not given)
     target   percentage, 1 to 100

     Returns { state, ... }. state is 'empty' | 'invalid' | 'ok'. */
  function compute(input) {
    var held = toNum(input && input.held);
    var attended = toNum(input && input.attended);
    var left = toNum(input && input.left);
    var target = toNum(input && input.target);
    if (target === null || target <= 0 || target > 100) target = 75;

    if (held === null || held === 0) return { state: 'empty', target: target };
    if (attended === null) attended = 0;
    if (attended > held) return { state: 'invalid', target: target, held: held, attended: attended };

    var t = target / 100;
    var currentPct = attended / held * 100;
    var belowNow = attended / held < t - EPS;
    var out = {
      state: 'ok',
      held: held,
      attended: attended,
      target: target,
      currentPct: currentPct,
      belowNow: belowNow,
      left: left
    };

    // Classes in a row needed to get back to the target, from today's numbers.
    if (belowNow && t < 1) {
      out.recoverIn = Math.max(0, Math.ceil((t * held - attended) / (1 - t) - EPS));
    } else {
      out.recoverIn = 0;
    }

    if (left === null) {
      // How many more classes you can miss and stay at the target, ignoring any classes left.
      out.missMax = t >= 1 ? 0 : Math.max(0, Math.floor(attended / t - held + EPS));
      return out;
    }

    // Semester view: all classes left are held, you choose how many of them to miss.
    var finishIfAll = (attended + left) / (held + left) * 100;
    out.finishIfAll = finishIfAll;
    var k = Math.floor(attended + left - t * (held + left) + EPS);
    if (k < 0) {
      out.impossible = true;
      out.missMax = null;
      return out;
    }
    out.impossible = false;
    out.missMax = Math.min(k, left);
    out.cappedAtLeft = k >= left;
    out.finishAtMissMax = (attended + left - out.missMax) / (held + left) * 100;
    return out;
  }

  return { compute: compute, pctText: pctText, round1: round1 };
});
