/* Collision Closer: True Labor Rate and Short-Pay Leak math. Pure functions, no DOM. */
(function (root) {
  "use strict";
  // input keys: overhead, wages, hours, currentRate, margin (percent), avgShort, cars
  var REQUIRED = ["overhead", "wages", "hours", "currentRate", "margin", "avgShort", "cars"];

  function num(v) {
    if (v === null || v === undefined) return null;
    var s = String(v).replace(/[$,%\s,]/g, "");
    if (s === "") return null;
    var n = Number(s);
    return isFinite(n) ? n : NaN;
  }

  function calculate(raw) {
    var v = {}, missing = [], errors = [];
    REQUIRED.forEach(function (k) {
      var n = num(raw[k]);
      if (n === null) { missing.push(k); return; }
      if (isNaN(n)) { errors.push(k + ": not a number"); return; }
      if (n < 0) { errors.push(k + ": cannot be negative"); return; }
      v[k] = n;
    });
    if (v.margin !== undefined && v.margin >= 100) errors.push("margin: must be under 100%");
    if (missing.length || errors.length) {
      return { status: errors.length ? "error" : "incomplete", missing: missing, errors: errors };
    }
    var shortMonthly = v.avgShort * v.cars;
    var out = {
      status: "ok",
      hoursZero: v.hours === 0,
      breakeven: null, target: null, gap: null,
      rateLeakMonthly: null, rateLeakAnnual: null,
      shortLeakMonthly: shortMonthly, shortLeakAnnual: shortMonthly * 12,
      totalMonthly: null, totalAnnual: null,
      rateAboveTarget: false
    };
    if (v.hours > 0) {
      out.breakeven = (v.overhead + v.wages) / v.hours;
      out.target = out.breakeven / (1 - v.margin / 100);
      out.gap = Math.max(0, out.target - v.currentRate);
      out.rateAboveTarget = v.currentRate >= out.target;
      out.rateLeakMonthly = out.gap * v.hours;
      out.rateLeakAnnual = out.rateLeakMonthly * 12;
      out.totalMonthly = out.rateLeakMonthly + out.shortLeakMonthly;
      out.totalAnnual = out.totalMonthly * 12;
    } else {
      // With zero billable hours the labor side cannot be computed; short-pay side still can.
      out.totalMonthly = out.shortLeakMonthly;
      out.totalAnnual = out.shortLeakAnnual;
    }
    return out;
  }

  var api = { calculate: calculate, num: num, REQUIRED: REQUIRED, EXAMPLE: {
    overhead: 28000, wages: 32000, hours: 800, currentRate: 58, margin: 40, avgShort: 220, cars: 6
  } };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.ShortPayCalc = api;
})(typeof window !== "undefined" ? window : globalThis);
