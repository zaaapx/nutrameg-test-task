/* Fasting Best.me — updated flow prototype.
   Vanilla JS, no build step. Data (steps, notes) is in flow.js.
   1. Helpers and state   2. Derived values   3. Shared UI   4. Screens
   5. Paywall and sheets  6. Sync and mount   7. Actions     8. Chrome (nav, notes, bar) */
(function () {
  "use strict";

  /* ---------- 1. Helpers and state ---------- */
  const F = FLOW, STEPS = F.steps, D = F.defaults;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const JPG = new Set(["recap"]);
  const img = n => "assets/img/" + n + (JPG.has(n) ? ".jpg" : ".png");
  const pic = (n, cls, alt) => `<img ${cls ? `class="${cls}" ` : ""}src="${img(n)}" alt="${alt || ""}">`;

  const state = {
    i: 0, lang: "on", plan: "trial", timerEnd: 0,
    a: { name: "", age: "", cm: "", weight: "", goal: "", pace: D.pace, walk: 1, email: "", consent: false, units: "metric" },   // canonical units: kg and cm
    sel: {}, card: { num: "", exp: "", cvc: "" }, emailErr: "", scratched: false
  };
  const A = state.a;
  const FRESH = JSON.stringify(state);                      // snapshot for Restart
  const cur = () => STEPS[state.i];
  let timers = [];
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; };
  const clearTimers = () => { timers.forEach(t => { clearTimeout(t); clearInterval(t); }); timers = []; };

  /* ---------- 2. Derived values ---------- */
  const TODAY = new Date(F.today + "T12:00:00");
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const addMonths = (d, n) => { const x = new Date(d), day = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + n);
    x.setDate(Math.min(day, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); return x; };
  const fmt = d => d.getDate() + " " + MON[d.getMonth()] + " " + d.getFullYear();
  const fmtShort = d => d.getDate() + " " + MON[d.getMonth()];
  const OK = { age: x => x >= 18 && x <= 99, cm: x => x >= 120 && x <= 220, weight: x => x >= 35 && x <= 300,
    goal: x => x < v("weight") && x >= range().min };
  // A valid answer, or the example profile (used when a step is skipped or left with an invalid value).
  const v = k => { const x = A[k]; return x !== "" && x != null && (!OK[k] || OK[k](x)) ? x : k === "goal" ? goalDefault() : D[k]; };
  const metric = () => A.units === "metric";
  const LB = 2.2046;
  const num = kg => Math.round(metric() ? kg : kg * LB);             // weight in the selected unit
  const unitW = () => metric() ? "kg" : "lb";
  const W = kg => num(kg) + " " + unitW();
  const paceNum = p => metric() ? p : Math.round(p * LB * 10) / 10;
  const paceTxt = () => paceNum(A.pace) + " " + unitW();
  const feet = () => { if (A.cm === "") return ["", ""]; const t = Math.round(A.cm / 2.54); return [Math.floor(t / 12), t % 12]; };
  const bmi = kg => kg / Math.pow(v("cm") / 100, 2);
  const range = () => { const m2 = Math.pow(v("cm") / 100, 2); return { min: Math.ceil(18.5 * m2), max: Math.round(24.5 * m2), ideal: Math.round(21 * m2) }; };
  // Goal while the field is untouched: the example profile, or, once the person has typed their own weight,
  // the suggested ideal weight (the client pre-fills the field with it).
  const goalDefault = () => { const r = range(), w = v("weight");
    if (A.weight === "" && D.goal < w && D.goal >= r.min) return D.goal;
    return r.ideal < w ? r.ideal : Math.max(r.min, Math.round(w * 0.95)); };
  const goalPrefill = () => { const g = goalDefault(); return g < v("weight") && g >= range().min ? num(g) : ""; };
  const lose = () => Math.max(1, v("weight") - v("goal"));
  const steady = () => addDays(TODAY, Math.ceil(lose() / A.pace * 7));
  const finalDate = () => addDays(steady(), -7);                   // one date after the honest "a bit faster" update
  const firstMonth = () => Math.max(1, Math.floor(A.pace * 4.345));
  const hasCondition = () => (state.sel["30"] || []).some(i => i !== 12);
  const nm = () => A.name || D.name;
  const mail = () => A.email || D.email;
  const plan = () => F.plans.find(p => p.id === state.plan);
  const money = n => "$" + Number(n).toFixed(2);
  const chargeDate = () => { const p = plan(); return fmt(p.periodMonths ? addMonths(TODAY, p.periodMonths) : addDays(TODAY, p.periodDays)); };
  const renewTxt = () => plan().renewAmount + " " + plan().renewEvery;
  const promoCode = () => nm().toLowerCase().replace(/[^a-z0-9]/g, "") + "_nov27";

  /* ---------- 3. Shared UI ---------- */
  const SECS = ["Start", "Habits", "Body", "Health", "Plan"];
  const logo = () => pic("logo", "logo", "Best.me Fasting");
  const backBtn = () => `<button class="back" data-act="back">${pic("ic-back")}Back</button>`;
  // Quiz header component: Sections (back, logo, five sections; no step counter), Logo only (logo), Steps (logo and stepper)
  function header(s) {
    if (s.header === "logo") return `<header class="hd hd--logo"><div class="hd__row">${logo()}</div></header>`;
    if (s.stepper) return `<header class="hd hd--steps"><div class="hd__row">${logo()}</div><div class="stepper" role="progressbar" aria-valuenow="${s.stepper}" aria-valuemax="4">${[1, 2, 3, 4].map(n => `<i class="${n <= s.stepper ? "is-on" : ""}"></i>`).join("")}</div></header>`;
    if (!s.sec) return "";
    const k = SECS.indexOf(s.sec[0]);
    const segs = SECS.map((n, i) => `<div class="${i === k ? "is-on" : ""}"><i><b style="width:${i < k ? 100 : i === k ? s.sec[1] : 0}%"></b></i><span>${n}</span></div>`).join("");
    return `<header class="hd hd--sec"><div class="hd__row">${backBtn()}${logo()}<i class="hd__bal"></i></div><div class="secprog" role="progressbar" aria-label="Section ${k + 1} of 5: ${s.sec[0]}">${segs}</div></header>`;
  }
  const btn = (label, act, attrs) => `<button class="btn" data-act="${act}" ${attrs || ""}>${label}</button>`;
  const ter = (label, act, attrs) => `<button class="btn btn--ter" data-act="${act}" ${attrs || ""}>${label}</button>`;
  // Question title component: title 20 ExtraBold, supporting line 14 Medium below it or above it
  const qt = (title, o) => { o = o || {}; const sub = o.sub ? `<p class="sub">${o.sub}</p>` : "";
    return `<div class="qt">${o.above ? sub : ""}<h1 class="h1${o.accent ? " h1--accent" : ""}"${o.id ? ` id="${o.id}"` : ""}>${title}</h1>${o.above ? "" : sub}</div>`; };
  const irow = (icon, text, small, cls) => `<div class="irow${small ? " irow--s" : ""}${cls ? " " + cls : ""}">${pic(icon)}<span>${text}</span></div>`;
  const cta = (label, act, attrs) => `<div class="cta">${btn(label, act || "next", attrs)}</div>`;
  const stars = () => pic("stars", "stars", "5 stars");
  const NUTRI = "[Reviewed by our nutritionist] · general information, not medical advice";
  const unitField = (label, inner, err) => `<label class="unit"><span>${label}</span><span class="unit__box${err ? " is-err" : ""}">${inner}</span></label>`;
  const uval = (input, unit) => `<span class="unit__val">${input}<small>${unit}</small></span>`;
  const NUM_LABEL = { age: "Age, years", cm: "Height, centimetres", ft: "Height, feet", inch: "Height, inches", weight: "Current weight" };
  const numIn = (key, val, max) => `<input data-in="${key}" inputmode="numeric" enterkeyhint="next" maxlength="${max || 3}" value="${val === "" || val == null ? "" : val}" aria-label="${NUM_LABEL[key] || key}">`;
  const unitsToggle = () => `<span class="segc" role="group" aria-label="Units"><button data-act="units" data-u="metric" class="${metric() ? "is-on" : ""}">Metric</button><button data-act="units" data-u="imperial" class="${metric() ? "" : "is-on"}">Imperial</button></span>`;

  /* ---------- 4. Screens ---------- */
  const S = {};

  S.landing = s => {
    const sel = state.sel[s.id] || [];
    const opts = s.options.map((o, i) => `<button class="opt opt--cb${sel.includes(i) ? " is-sel" : ""}" data-act="pick" data-i="${i}" aria-pressed="${sel.includes(i)}"><span class="cb"></span><span class="opt__text">${esc(o.label)}</span></button>`).join("");
    const chat = `<svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M9.500 3C5.400 3 2 5.700 2 9.100c0 1.500.7 2.900 1.800 4L3 16.300l3.400-1.500c1 .3 2 .5 3.100.5 4.100 0 7.500-2.700 7.500-6.100S13.600 3 9.500 3z"/><path d="M18.700 10.200c0 3.700-3.600 6.700-8.200 6.900 1.200 1.300 3.100 2.100 5.200 2.100.9 0 1.700-.1 2.500-.4l3 1.300-.7-2.800c.9-.9 1.500-2.100 1.500-3.300 0-1.600-1.300-3.100-3.300-3.800z"/></svg>`;
    const info = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#fff"/><rect x="11" y="10.500" width="2" height="6" rx="1" fill="#214f62"/><circle cx="12" cy="8" r="1.200" fill="#214f62"/></svg>`;
    return header({ header: "logo" }) + `<div class="hero">
        <div class="qt qt--8"><h1 class="h1"><em>Lose weight</em> by making small changes</h1><p class="sub">Your personal intermittent fasting plan · 1-week trial</p></div>
        <div class="rating">${pic("laurel-l", "laurel")}<div>${pic("stars-sm", "stars", "5 stars")}<b>500k</b><span>Happy users</span></div>${pic("laurel-r", "laurel")}</div>
        <div class="goalq"><p class="landing-q">What are you determined to achieve?</p><div class="opts">${opts}</div></div>
      </div>
    <footer class="landing-foot">
      <div class="grp g12"><h4>Disclaimer</h4><p>The outcomes you achieve may differ based on factors such as your initial condition, objectives, dedication, and the accuracy of the information presented in this form.<br><br>The content provided on this website should not be considered medical advice. It is your responsibility to prioritize your health and safety at all times. For any inquiries, please consult a medical professional.</p></div>
      <div class="grp g8">${pic("logo-white", "badges", "Best.me Fasting")}<h4>The service is provided by certified nutrition experts and trainers.</h4></div>
      <div class="grp g24">
        <div class="grp g24"><div class="grp g8"><h4>${chat}Chat with us</h4><p>Our certified Nutritionist team is available through your account chat section. We are here for you 24/7.</p></div>
          <div class="grp g8"><h4>${info}Get help</h4><p>Want to learn more about intermittent fasting, want to manage your subscription, or have any questions? Just click on <a href="#" data-act="noop">Support</a>.</p></div></div>
        <div class="links"><a href="#" data-act="noop">Terms of privacy policy</a><a href="#" data-act="noop">Terms of subscription services</a></div>
        <div class="grp g24"><p>The results differ from person to person. This site is not a part of the Facebook website of Facebook Inc. Additionally this site is NOT endorsed by Facebook in any way. Facebook is a trademark of Facebook, Inc</p><p class="copy">Fasting Best.me all rights reserved 2026</p></div>
      </div>
    </footer><div class="cta cta--screen">${btn("Continue", "next", sel.length ? "" : "disabled")}</div>`;   // Continue is always there; disabled until a goal is chosen
  };

  const CHEV = `<svg class="chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  S.imgchoice = s => {
    const sel = state.sel[s.id] || [];
    return header(s) + `<div class="content">${qt(esc(s.title), { sub: s.sub })}<div class="imgopts">${s.options.map((o, i) =>
      `<button class="imgopt${sel.includes(i) ? " is-sel" : ""}" data-act="pick" data-i="${i}">${pic(o.img)}${esc(o.label)}</button>`).join("")}</div></div>`;
  };

  S.choice = s => {
    const sel = state.sel[s.id] || [];
    const opts = s.options.map((o, i) => {
      const on = sel.includes(i);
      let cls = "opt", inner;
      if (s.variant === "shape") { cls += " opt--shape"; inner = `<span class="opt__text">${esc(o.label)}</span>${o.img ? pic(o.img) : ""}${CHEV}`; }
      else {
        if (s.multi) cls += " opt--cb"; else if (o.img) cls += " opt--media";
        const chev = !s.multi;                                     // single choice: the tap moves on, so the card shows a chevron
        inner = (s.multi ? `<span class="cb"></span>` : "") + (o.img ? pic(o.img, "opt__media") : "") +
          `<span class="opt__text">${esc(o.label)}${on && o.feedback ? `<span class="opt__fb">${esc(o.feedback)}</span>` : ""}</span>` + (chev ? CHEV : "");
      }
      return `<button class="${cls}${on ? " is-sel" : ""}" data-act="pick" data-i="${i}" aria-pressed="${on}">${inner}</button>`;
    }).join("");
    const needBtn = (s.multi || s.confirm) && sel.length;
    return header(s) + `<div class="content">${s.hero ? pic(s.hero, "hero-photo") : ""}${qt(esc(s.title), { sub: s.sub })}<div class="opts">${opts}</div>${needBtn ? `<div class="cta">${btn("Continue", "next")}</div>` : ""}</div>`;
  };

  S.includes = s => header(s) + `<div class="content">${qt("You’re in the right place!", { sub: "Here’s what your plan will include" })}
      <div class="grp g12"><div class="card card--r12 list">${["A weight loss plan tailored to your weight, health and lifestyle", "600+ healthy recipes for your everyday meals", "Intermittent fasting timer for your fasting and eating periods", "Guidance and support from certified nutritionists"].map(t => irow("ic-check-soft", t)).join("")}</div>
      <div class="review-wrap"><div class="review"><header><span>Yvette K.</span>${stars()}</header>For the first time a weight loss app actually worked. So easy to follow and track progress. It's like your own personal weight loss coach!</div></div></div>
      ${cta("Continue")}</div>`;

  S.ifexplainer = s => header(s) + `<div class="content">
      <p class="body center">In Intermittent Water Fasting you <b>switch between periods of eating and fasting</b>.</p>
      <div class="if-sched">${pic("if-photos", "if-photos", "Fasting period and eating period")}
        <div class="if-labels"><div><svg viewBox="0 0 212 60" preserveAspectRatio="none" aria-hidden="true"><path fill="#099f96" d="M8 12H28.2L42.2 0l14 12H204a8 8 0 0 1 8 8v32a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8V20a8 8 0 0 1 8-8z"/></svg><span>Fasting Period</span></div><div><svg viewBox="0 0 131 60" preserveAspectRatio="none" aria-hidden="true"><path fill="#ec761c" d="M7.500 12H86.300L99.500 0l13.200 12H123.500a7.500 8 0 0 1 7.500 8v32a7.500 8 0 0 1-7.500 8H7.500A7.500 8 0 0 1 0 52V20a7.500 8 0 0 1 7.500-8z"/></svg><span>Eating period</span></div></div></div>
      <div class="if-card"><h3>How can it benefit you:</h3>
        <div class="list">${["Weight loss", "Better appetite control", "Boosted fat burning", "Balanced blood sugar and energy levels", "Improved mood and mental clarity", "Supported growth of new nerve cells", "Reduced “bad” cholesterol", "Reduced risk of inflammation", "And many more improvement"].map(t => irow("ic-feature", t, 1)).join("")}</div></div>
      ${cta("Continue")}</div>`;

  S.daypreview = s => header(s) + `<div class="content">${qt("This is how your day will look", { sub: "Built from the meal times you just gave us." })}
      <div class="grp g12"><div class="daycard">
        <div class="daybar"><div style="flex:163"><i></i><span>00:00</span></div><div style="flex:107"><i style="background:var(--teal)"></i><span>12:00</span></div><div style="flex:54"><i></i><span>20:00</span></div></div>
        <div class="dayrow"><i style="background:var(--teal)"></i><div><b>Eating window · 12:00 – 20:00</b><span>Your usual lunch and dinner fit inside</span></div></div>
        <div class="dayrow"><i></i><div><b>Fasting · 20:00 – 12:00</b><span>16 hours, most of them while you sleep</span></div></div>
        <hr class="divider">
        <div class="list">${irow("ic-check-circle", "Fasting timer for your fasting and eating periods", 1)}${irow("ic-check-circle", "Recipes for your eating window", 1)}</div>
      </div>
      <p class="caption">Example times. Your plan uses the meal times you gave us.</p></div>${cta("Continue")}</div>`;

  S.lesson168 = s => header(s) + `<div class="content">${qt("What happens during a 16:8 fast")}
      <div class="grp g12"><div class="daycard">
        <div class="fastbar"><div style="flex:1"><i style="background:var(--bg-subtle)"></i><span>0 h</span></div><div style="flex:2"><i></i><span>4 h</span></div><div style="flex:1"><i style="background:var(--teal)"></i><span>12 h</span></div></div>
        <div class="grp g12">${[["0–4 h", "You digest your last meal as usual"], ["4–12 h", "Your body starts using stored energy"], ["12–16 h", "Many people feel hungry here at first — it usually gets easier after the first week"]].map(r => `<div class="lessonrow"><span class="chip">${r[0]}</span><span>${r[1]}</span></div>`).join("")}</div>
      </div><p class="caption">${NUTRI}</p></div>${cta("Got it")}</div>`;

  S.lessondrinks = s => header(s) + `<div class="content">${pic("emoji-thumb", "thumb")}${qt("What can you drink while fasting?")}
      <div class="grp g12"><div class="card card--line list">${irow("ic-feature", "Water — as much as you like")}${irow("ic-feature", "Black coffee and unsweetened tea")}${irow("ic-close-sm", "Drinks with calories — keep them for your eating window")}</div>
      <p class="caption">${NUTRI}</p></div>${cta("Got it")}</div>`;

  S.thanks = s => header(s) + `<div class="content">${pic("thanks", "photo-round")}
      ${qt("Thanks for being honest with us 🩵", { sub: "Knowing about your health helps us to tailor what works best for you. Let’s keep the momentum going!" })}${cta("Continue")}</div>`;

  S.age = s => header(s) + `<div class="content">${qt("How old are you?", { sub: "Let’s fine-tune your plan!", above: 1 })}
      ${unitField("Enter your age", uval(numIn("age", A.age, 2), "years"))}${cta("Continue")}</div>`;

  S.height = s => header(s) + `<div class="content">${qt("What is your current height?")}${unitsToggle()}
      ${unitField("Enter your height", metric() ? uval(numIn("cm", A.cm === "" ? "" : Math.round(A.cm), 3), "cm")
        : uval(numIn("ft", feet()[0], 1), "ft") + uval(numIn("inch", feet()[1], 2), "in"))}
      ${cta("Continue")}</div>`;

  S.weight = s => header(s) + `<div class="content">${qt("What is your current weight?")}${unitsToggle()}
      ${unitField("Enter your current weight", uval(numIn("weight", A.weight === "" ? "" : num(A.weight), 3), unitW()))}
      <div id="bmiBox"></div>${cta("Continue")}</div>`;

  S.goal = s => { const r = range(); return header(s) + `<div class="content">${qt("What is your goal weight?")}${unitsToggle()}
      <div class="grp g8"><label class="unit" style="justify-self:center"><span>Enter your goal weight</span><span class="unit__box" id="goalBox"><span class="unit__val"><input data-in="goal" inputmode="numeric" maxlength="3" placeholder="${num(r.ideal)}" value="${A.goal === "" ? goalPrefill() : num(A.goal)}" aria-label="Goal weight"><small>${unitW()}</small></span></span></label>
        <p class="caption" id="goalHelp"></p></div>
      <div class="hintcard">${pic("emoji-target")}<div><b class="t">Suggested ideal weight: ${W(r.ideal)}</b><span>Let’s set a goal that feels good and healthy — somewhere in the <b>${num(r.min)}-${W(r.max)}</b> range. You’ve got this!</span></div></div>
      ${cta("Continue")}</div>`; };

  const chart = () => `<div class="chart" style="background-image:url(${img("curve-lg")})"><span class="pin">${W(v("weight"))}</span><span class="pin pin--goal">${W(v("goal"))}</span></div>`;

  S.projection = s => header(s) + `<div class="content" style="--gap:36px">
      <div class="grp g24">${qt("", { sub: "Your projected progress", above: 1, accent: 1, id: "projDate" })}
        <div class="grp g8">${chart()}<p class="caption">Illustrative. Individual results vary.</p></div>
        <div class="callout">${pic("emoji-target")}<span>Here's your projected weight loss timeline. Adjust your pace below and the date will update.</span></div></div>
      <div class="grp g16"><div class="pace"><b id="paceLabel"></b><span id="paceSub"></span></div>
        <div class="range"><input type="range" min="0.5" max="1" step="0.25" value="${A.pace}" data-in="pace" aria-label="Weight loss pace"><div class="range__labels"><span id="paceMin"></span><span id="paceMax"></span></div></div></div>
      ${cta("Continue")}</div>`;

  S.walking = s => header(s) + `<div class="content">${qt("How much time on average do you spend walking each day?")}
      ${pic("footsteps", "footsteps")}
      <div class="grp g16"><div class="pace"><b id="walkLabel"></b></div>
        <div class="range"><input type="range" min="0" max="2" step="1" value="${A.walk}" data-in="walk" aria-label="Walking time"><div class="range__labels"><span>Less than 20 minutes</span><span>2h and more</span></div></div></div>
      ${cta("Continue")}</div>`;

  S.faster = s => header(s) + `<div class="content">${qt("Good news: your plan got a bit faster")}
      <div class="grp g24">${qt(`${W(v("goal"))} goal by ${fmt(finalDate())}`, { sub: "Your projected progress", above: 1, accent: 1 })}
        <div class="grp g8">${chart()}<p class="caption">Illustrative. This is the date you’ll see in your plan, on the next screens and in emails.</p></div></div>
      <div class="callout">${pic("emoji-target")}<span>Based on your activity and sleep answers, we adjusted your pace: ${fmtShort(steady())} → ${fmt(finalDate())}.</span></div>
      ${cta("Continue")}</div>`;

  S.loader = s => `<div class="loader">
      <div class="grp g8"><div class="ring"><svg viewBox="0 0 158 158"><circle cx="79" cy="79" r="77" stroke="rgba(255,255,255,.35)"/><circle id="ringArc" cx="79" cy="79" r="77" stroke="#fff" stroke-linecap="round" stroke-dasharray="483.8" stroke-dashoffset="483.8"/></svg><b id="ringPct">0%</b></div>
        <h1 class="h1">Generating your custom weight loss plan</h1></div>
      <div class="grp g12"><div class="card"><h3>Building your plan from your answers</h3>
        ${[`Goal: ${num(v("weight"))} → ${W(v("goal"))} at a steady ${paceTxt()} per week`, "Eating window matched to your meal times", "Health answers checked", "Building your daily schedule…"].map(t => `<div class="lrow">${pic("ic-check-soft")}<span>${t}</span></div>`).join("")}</div>
      <p class="next">Next: enter your email to get your plan</p></div></div>`;

  S.email = s => header(s) + `<div class="content" style="--gap:36px">
      <div class="grp g16">${qt("Your plan is ready", { sub: "Enter your email and we’ll send it to you." })}
        <div class="plansum"><div>Eating window<b>12:00 – 20:00</b></div><div>First week<b>Day-by-day schedule</b></div><div>Goal<b>${W(v("goal"))} by ${fmt(finalDate())}</b></div></div></div>
      <div class="grp g24"><div class="grp g12">
          <div class="grp g8"><div><input class="field${state.emailErr ? " is-err" : ""}" id="emailField" data-in="email" type="email" autocomplete="email" inputmode="email" enterkeyhint="send" placeholder="Enter your email address" value="${esc(A.email)}" aria-label="Email" aria-describedby="emailErr">
            <div class="suggest" id="suggest"></div><p class="errtext" id="emailErr" role="alert">${esc(state.emailErr)}</p></div>
          ${irow("ic-privacy", `We’ll only use your email to send your plan · <a href="#" data-act="noop" style="color:inherit">Privacy policy</a>`, 1)}</div>
          <button class="consent" data-act="consent" role="checkbox" aria-checked="${A.consent}"><span class="cb${A.consent ? " is-on" : ""}"></span>Send me fasting tips and recipes</button></div>
        <p class="terms">By clicking “Send my plan” you acknowledge that you have read, understood and accepted the Terms of Use and Privacy Policy.</p></div>
      ${cta("Send my plan", "sendplan")}</div>`;

  S.name = s => header(s) + `<div class="content">${qt("What should we call you?", { sub: "We’d love to get to know you! ☺️", above: 1 })}
      <input class="field" data-in="name" autocomplete="given-name" enterkeyhint="next" placeholder="Your name" value="${esc(A.name)}" aria-label="Your name">
      ${cta("Continue")}</div>`;

  S.yesno = s => header(s) + `<div class="content">${qt(esc(s.title))}${pic(s.img, "yesno-photo")}
      <div class="cta"><div class="yesno">${ter("No", "next")}${btn("Yes! Let’s go!", "next")}</div></div></div>`;

  S.signature = s => header(s) + `<div class="content">
      <div class="grp g16">${qt(`Let’s make it official, ${esc(nm())}!`)}
        <div class="signlist">${["I’ll achieve my weight loss goal!", "I’ll feel confident and energetic!", "I’ll build healthy habits!", "I’ll feel better day by day!"].map(t => irow("ic-tick", t, 1)).join("")}</div></div>
      <div class="grp g8 grp--c"><div class="pad"><canvas id="pad" aria-label="Signature pad"></canvas><span>Sign your name here</span></div>
        <div class="grp g12 grp--c"><p class="padnote">${pic("ic-lock-sm")}Your signature is not recorded</p>
          <button class="clearbtn" data-act="clearsign">${pic("ic-clear-sign")}Clear signature</button></div></div>
      ${cta("Continue")}</div>`;

  S.plan = s => header(s) + `<div class="content">${qt(`${esc(nm())}, you can reach ${W(v("goal"))} by ${fmt(finalDate())}`, { sub: "YOUR PLAN", above: 1 })}
      <div class="grp g12"><div class="projcard"><div class="stats"><div class="stat"><span>Today</span><b>${W(v("weight"))}</b></div><div class="stat stat--r"><span>${fmt(finalDate())}</span><b>${W(v("goal"))}</b></div></div>${pic("curve-sm")}</div>
        <div class="notecard">About ${W(firstMonth())} in the first month, then a steady pace to your goal.</div>
        <p class="caption">Illustrative. Results vary with how closely you follow the plan.</p></div>${cta("Next")}</div>`;

  const bmiPos = b => Math.min(98, Math.max(2, 3.53 + (b - 15) / 20 * 92.93));   // ticks 15…35 sit at 3.5%…96.5% of the bar
  const tipPos = pos => pos > 40 && pos < 60 ? 50 : Math.min(83, Math.max(17, pos));   // the label sits in the middle, as in Figma, and follows the marker only when the marker is far from it
  S.bmi = s => { const b = bmi(v("goal")), pos = bmiPos(b);
    return header(s) + `<div class="content">${qt("You’ll achieve a <em>healthier BMI</em>", { sub: "Which affects how you’ll look and feel daily" })}
      <div class="grp g12"><div class="bmicard"><small>Achieved BMI</small><b>${b.toFixed(1)}</b>
        <div class="bmiscale"><div class="bmitiprow"><span class="bmitip" style="left:${tipPos(pos)}%">Your new BMI</span></div><div class="ticks"><span>15</span><span>20</span><span>25</span><span>30</span><span>35</span></div>
        <div class="bmibar">${[15, 20, 25, 30, 35].map(t => `<i style="left:${bmiPos(t)}%"></i>`).join("")}<span class="bmimark bmimark--cur" style="left:${bmiPos(bmi(v("weight")))}%"></span><span class="bmimark" style="left:${pos}%"></span></div><div class="ends"><span>Normal</span><span>Obese</span></div></div></div>
      <p class="caption">BMI stands for Body Mass Index</p></div>${cta("Next")}</div>`; };

  S.recap = s => { const c = hasCondition();
    return header(s) + `<div class="content"><h1 class="h1 center">Your plan fits your health answers</h1>
      <div class="recapnote${c ? " recapnote--warn" : ""}">${pic("apple")}<span>${c ? "We’ll keep your eating windows gentle. Check with your doctor before you start fasting." : "Based on your answers, no restrictions noted."}</span></div>
      <div class="grp g12"><p class="body muted">We use what you told us to set your eating windows. What to expect:</p>
        <div class="listcard">${["More regular meals", "A clearer sense of hunger and fullness", "A routine that fits your day"].map(t => irow("ic-check-circle", t, 1)).join("")}</div>
        <p class="caption">${NUTRI}</p></div>${cta("Next")}</div>`; };

  S.social = s => header(s) + `<div class="content">${qt("Your success story <em>starts now</em>", { sub: `[Verified number] women have started a plan with Fasting Best.me. Ready to join them, ${esc(nm())}?` })}
      <div class="grp g8"><div class="carousel">${[["Aija B.", "I was surprised at how effective this app is. Tracking is effortless, weight is dropping and my motivation increases."], ["Diana S.", "Down 15 kg. All with Fasting Best.me personalized plan."], ["[Name]", "[Verified review with a typical result]"]]
        .map(r => `<div class="review review--wide"><header><span>${r[0]}</span>${stars()}</header>${r[1]}</div>`).join("")}</div>
      <div class="dots"><i></i><i></i><i></i></div></div>
      <div class="nutri"><h3>Our nutritionists</h3><div>${[["nutri-1", "Elina"], ["nutri-2", "Anna"], ["nutri-3", "Simona"]].map(n => `<figure>${pic(n[0], "", n[1])}${n[1]}</figure>`).join("")}</div></div>
      ${cta("Get my weight loss plan")}</div>`;

  S.scratch = s => `<div class="scratch${state.scratched ? " is-open" : ""}" id="scratch">${pic("confetti", "confetti")}
      ${header({ header: "logo" })}
      <div class="content">${qt("Reveal your discount!", { sub: "We appreciate your commitment and want you to get started with some extra motivation, so we prepared a <b>discount for you!</b>" })}
        <div class="grp g12 grp--c"><button class="scard" data-act="scratch" aria-label="Scratch it off: tap to reveal your discount"><small>Scratch it off</small><span class="scard__in"><span class="scard__win"><b>60%</b><i class="scard__cover"></i></span><small>off your Personal Plan</small><small>Applied automatically at checkout</small></span></button>
        <div class="countdown" id="countdown">4</div></div></div></div>`;

  S.thankyou = s => { const p = plan();
    return header(s) + `<div class="content">
      <div class="grp g12 grp--c">${pic("ic-success", "success-ic", "Done")}${qt("You’re in! Your plan is ready", { sub: `We sent a login link and your receipt to ${esc(mail())}.` })}</div>
      <div class="fwin"><span class="small muted">Your first fasting window</span><b>Starts today at 20:00</b></div>
      <div class="grp g8"><div class="order order--8">${sum(`${p.title} — paid today`, money(p.price), "total")}<hr class="divider">${sum(`Next charge · ${chargeDate()}`, p.renewAmount)}</div>
        <div class="grp g4"><p class="body">Then ${p.renewEvery} until you cancel. We’ll email you 3 days before each charge.</p>${irow("ic-shield", `30-day money-back guarantee — <a href="#" data-act="noop">terms</a>`, 1)}<p class="small muted">Seller: [legal entity, address]</p>
        <a href="#" class="small manage" data-act="noop">Manage or cancel subscription</a></div></div>
      <div class="cta"><div class="actions">${btn("Open my plan", "toast", `data-msg="End of the flow. Press Restart to begin again."`)}${ter("[Download the app]", "toast", `data-msg="The app link is a placeholder: to be confirmed by the client."`)}</div></div></div>`; };

  /* ---------- 5. Paywall and sheets ---------- */
  const sum = (label, amount, cls) => `<div class="sum${cls ? " sum--" + cls : ""}"><span>${label}</span><span>${amount}</span></div>`;
  const planCard = p => `<button class="plan${state.plan === p.id ? " is-sel" : ""}" data-act="plan" data-id="${p.id}" aria-pressed="${state.plan === p.id}">
      ${p.ribbon ? `<span class="plan__ribbon">${p.ribbon}</span>` : ""}<span class="plan__row"><span class="radio"></span>
      <span class="plan__info"><b>${p.title}</b><span class="plan__prices"><span class="pp"><s>${money(p.old)}</s><strong>${money(p.price)} today</strong></span><span class="badge">60% OFF</span></span>${p.renewLabel ? `<span class="plan__renew">${p.renewLabel}</span>` : ""}</span>
      <span class="plan__day"><b>$${p.day}</b>per day</span></span></button>`;
  const ctaPrice = () => `${money(plan().price)} for ${plan().title.replace(/ (trial|plan)$/, "").replace(/^(\d+) month$/, (m, n) => n === "1" ? "1 month" : n + " months")}`;   // "$7.00 for 1 week", as on the Figma button
  const renewLine = () => `${money(plan().price)} today, then ${renewTxt()} from ${chargeDate()} until you cancel. [Prices incl. VAT.]`;
  const GUARANTEE = "Get your money back if you follow your plan for 30 days and don’t see visible results.";
  const rstat = (label, value) => `<span class="rs"><small>${label}</small><b>${value}</b></span>`;

  S.paywall = s => {
    if (!state.timerEnd) state.timerEnd = Date.now() + 15 * 60 * 1000;
    const w = v("weight"), g = v("goal");
    return `<div class="pw">
      ${backBtn()}
      <div class="pw__sections">
      <div class="grp g8"><div class="recap"><div class="recap__head"><span>You today</span><i></i><span>You on ${fmt(finalDate())}</span></div>${pic("recap", "", "You today and at your goal")}
        <div class="recap__stats"><div>${rstat("Current weight", W(w))}${rstat("Current BMI", bmi(w).toFixed(1))}<small>Metabolic efficiency</small>${pic("metab-low")}</div><i></i>
        <div>${rstat("Achieved weight", W(g))}${rstat("Achieved BMI", bmi(g).toFixed(1))}<small>Metabolic efficiency</small>${pic("metab-high")}</div></div></div>
        <p class="caption">Illustrative. Individual results vary.</p></div>
      <section class="grp g12"><div class="grp g24">
          <div class="grp g12">${qt("Claim your weight loss plan!")}
            <div class="promo"><div class="promo__in"><div class="promo__head">${pic("ic-promo-tag")}Your 60% promo code is applied!</div>
            <div class="promo__body"><span class="codechip">${pic("ic-check-sm")}${esc(promoCode())}</span><span class="timer"><span><b data-tm></b><small>minutes</small></span><b>:</b><span><b data-ts></b><small>seconds</small></span></span></div></div></div></div>
          <div class="grp g12"><div class="plans" id="plans">${F.plans.map(planCard).join("")}</div>
            <p class="renewline" id="renewLine">${renewLine()}</p></div></div>
        <div class="grow">${pic("seal")}<span>30-day money-back guarantee · <a href="#" data-act="noop">Terms</a></span></div></section>
      <section class="grp g24"><div class="grp g8">${qt("What’s included?", { sub: "The perfect combination of healthy meals, effective exercises and accompanying tools for the fastest and lasting results" })}
          ${pic("included", "hero-img", "The app: fasting timer and recipes")}</div>
        <div class="list muted">${["Specifically tailored weight loss plan to achieve your goals the fastest and easiest way possible according to your weight, health and lifestyle", "600+ delicious, nutritious and healthy recipes for all your everyday meals", "Intermittent fasting timer to track your fasting and eating periods", "An abundance of weight-loss insights and tricks", "Exclusive guidance and support throughout your weight loss journey by our certified nutritionists to guarantee the best results"].map(t => irow("ic-feature-pay", t)).join("")}</div></section>
      <section class="grp g24"><div class="grp g16">${qt("Stories from people who followed their plan")}
          <div class="grp g16"><div class="ba"><div>${pic("story-before", "", "Before")}Before</div><div>${pic("story-after", "", "After")}After</div></div>
            <div class="story"><b>[Result and time frame — verified, typical]</b><div class="grp g2"><p class="body">“[Verified quote from a customer with a typical result.]”</p><p class="body">-[Name, date]</p></div></div></div></div>
        <div class="carousel carousel--12">${[["av-aija", "Aija B.", "I hardly ever leave a review but I love this app so much that I had to write about it. I already lost a lot of weight and my stomach feels so much better and is visually flatter. Highly recommended!", 29], ["av-jane", "Jane F.", "Down 14 kg. All with Fasting Best.me personalised plan.", 44], ["av-peter", "Peter R.", "For the first time a weight loss app actually worked. So easy to follow and track progress. It's like your own personal weight loss coach!", 21]]
          .map(c => `<div class="comment">${pic(c[0])}<div class="comment__b"><div><b>${c[1]}</b>${c[2]}</div><footer><span class="links"><span>Love</span><span>Reply</span></span><span class="likes">${pic("ic-like")}${c[3]}</span></footer></div></div>`).join("")}</div></section>
      <section class="grp g16"><div class="counter-card"><div class="cc"><div>${pic("emoji-muscle")}<b>[500,000+]</b>${pic("emoji-muscle")}</div><p class="small">First time users have achieved their weight goal with us and embraced a healthier lifestyle</p></div></div>
        <div class="gblock"><header>${pic("seal")}30-day money back guarantee</header><p>${GUARANTEE} <a href="#" data-act="noop">Read the terms.</a></p></div></section>
      </div>
    </div>
    <div class="cta cta--screen">${btn(`<span class="btn__2l"><span>Get my plan · <span id="ctaPrice">${ctaPrice()}</span></span><small>Discount ends in <span class="btn__timer" data-timer></span></small></span>`, "checkout")}</div>`;   // one big button pinned to the bottom: discount and time left are in it
  };

  const sheetHead = (title, closeTo, back) => `<i class="grabber"></i><div class="sheet__h">${back ? `<button class="b" data-act="goto" data-id="${back}" aria-label="Back">${pic("ic-back")}</button>` : ""}<h2 id="sheetTitle">${title}</h2><button class="x" data-act="goto" data-id="${closeTo}" aria-label="Close">${pic("ic-close")}</button></div>`;
  const payBtn = m => ({ apple: `<button class="pay pay--apple" data-act="pay">Apple Pay</button>`,
    paypal: `<button class="pay pay--paypal" data-act="pay">PayPal</button>`, card: `<button class="pay pay--card" data-act="goto" data-id="46b"><span>Pay with card</span>${pic("card-brands", "", "Visa, Mastercard, Maestro, Amex, UnionPay")}</button>` }[m]);
  const cardForm = () => `<div class="cardform">
      <label class="cf">Card number<input data-card="num" inputmode="numeric" autocomplete="off" placeholder="1234 1234 1234 1234" value="${esc(state.card.num)}"></label>
      <div class="two"><label class="cf">Expiry<input data-card="exp" inputmode="numeric" autocomplete="off" placeholder="MM / YY" value="${esc(state.card.exp)}"></label>
      <label class="cf">CVC<input data-card="cvc" inputmode="numeric" autocomplete="off" placeholder="123" maxlength="4" value="${esc(state.card.cvc)}"></label></div></div>`;
  const payCardBtn = () => btn(`Pay ${money(plan().price)}`, "paycard");
  const cardPay = () => `<div class="grp g24"><div class="grp g16">${cardForm()}${sum("Due today", money(plan().price), "total")}</div>${payCardBtn()}
      <div class="grp g4"><p class="body center">Then ${renewTxt()} from ${chargeDate()} until you cancel.</p>${irow("ic-lock", "Secure payment · [Best.me doesn’t store your card details]", 1)}</div></div>`;
  const PAY = ["apple", "paypal", "card"];                        // the prototype shows the iPhone case: Apple Pay first (the rule for other devices is in the note of step 46)
  const methods = () => PAY.map(payBtn).join("");
  const fromLine = () => `From ${chargeDate()}: ${renewTxt()} until you cancel.`;

  const SHEET = {
    pay: () => { const p = plan(), save = p.old - p.price;
      return sheetHead("Pay securely", "47") + `<div class="grp g16"><div class="grp g8"><div class="order"><div class="order__lines">${sum(p.title, money(p.old))}${sum("Intro discount −60%", "−" + money(save), "disc")}<hr class="divider"></div>${sum("Due today", money(p.price), "total")}</div>
          <p class="body">${fromLine()} [Prices incl. VAT.]</p></div>${irow("ic-shield", "30-day money-back guarantee", 1, "irow--c")}</div>
        <div class="grp g8"><div class="methods" id="methods">${PAY.map(() => `<div class="skeleton"></div>`).join("")}</div>
          <p class="caption">By paying, you agree to the Terms. Your subscription renews automatically until you cancel in your account.</p></div>
        <p class="demo">Prototype: the buttons only simulate a payment. Nothing is charged or sent.</p>`; },
    card: () => sheetHead("Pay with card", "47", "46") + cardPay() +
      `<p class="demo">Prototype: no real payment, so don’t enter a real card. Any digits work; a number ending in 0002 is declined.</p>`,
    declined: () => sheetHead("Pay securely", "47") + `<div class="errbox" role="alert"><b>Your bank declined the payment</b><span>We didn’t charge you. Try another card or a wallet.</span></div>
      <div class="methods">${payBtn("apple")}${btn("Try the card again", "goto", `data-id="46b"`)}${ter("Use another card", "newcard")}</div>`,
    exit: () => sheetHead("Before you go — what stopped you?", "45") + `<p class="body muted">Your price stays the same · <span data-timer></span> left</p>
      <div class="opts"><button class="opt" data-act="goto" data-id="47b">Not sure it will work for me</button><button class="opt" data-act="goto" data-id="46">Problem with payment</button><button class="opt" data-act="goto" data-id="47c">I want to think about it</button></div>
      ${btn("Back to payment", "goto", `data-id="46"`)}`,
    "exit-guarantee": () => sheetHead("You can try it risk-free", "45") + `<div class="gblock"><header>${pic("seal")}30-day money back guarantee</header><p>Follow your plan for 30 days. If you don’t see visible results, we refund you in full. <a href="#" data-act="noop">Read the terms.</a></p></div>
      <div class="review"><header><span>[Name, date]</span>${stars()}</header>[Verified review with a typical result]</div>
      ${sum("Due today", money(plan().price), "total")}<p class="body">${fromLine()}</p>${btn("Continue to payment", "goto", `data-id="46"`)}`,
    "exit-email": () => sheetHead("We’ll keep this price for 24 hours", "45") + `<p class="body">We’ll send your plan and a checkout link to ${esc(mail())}.</p>
      ${sum("Due today", money(plan().price), "total")}<p class="body">${fromLine()}</p>
      <div class="actions">${btn("Email me my plan", "emailplan")}${ter("Back to payment", "goto", `data-id="46"`)}</div>`
  };

  /* ---------- 6. Sync (live parts of a screen) and mount ---------- */
  const setHTML = (id, h) => { const e = $("#" + id); if (e) e.innerHTML = h; };
  const setBtn = ok => { const b = $("#screen .cta .btn"); if (b) b.disabled = !ok; };
  const SYNC = {
    age: () => setBtn(A.age !== "" && OK.age(A.age)),
    height: () => setBtn(A.cm !== "" && OK.cm(A.cm)),
    weight: () => { const ok = A.weight !== "" && OK.weight(A.weight); setBtn(ok);
      if (!ok) return setHTML("bmiBox", "");
      const b = bmi(A.weight), cat = b < 18.5 ? "Underweight" : b < 25 ? "Normal" : b < 30 ? "Overweight" : "Obese";
      setHTML("bmiBox", `<div class="hintcard hintcard--warn">${pic("ic-bmi-warn")}<div><b class="t">Your BMI is ${b.toFixed(1)}, which puts you into ${cat} category</b><span>${b >= 25 ? "There might be some health risks at your current weight. We will create a custom plan that will help you reach a healthy weight easy and fast." : "We will create a custom plan around your goal."}</span></div></div>`); },
    goal: () => { const r = range(), el = $('[data-in="goal"]'), box = $("#goalBox"); let err = "";
      const g = A.goal !== "" ? A.goal : (el && el.value !== "" ? goalDefault() : "");   // untouched field = pre-filled value
      if (g !== "" && g < r.min) err = `Choose a goal of ${W(r.min)} or more.`;
      else if (g !== "" && g >= v("weight")) err = "Your goal should be below your current weight.";
      if (box) box.classList.toggle("is-err", !!err);
      const diff = v("weight") - g;
      setHTML("goalHelp", err ? `<span style="color:var(--error)">${err}</span>` : g === "" ? "" : `Losing ${W(diff)} = ${(diff / v("weight") * 100).toFixed(1)}% of your weight. Even 5–10% is a meaningful change.`);
      setBtn(g !== "" && !err); },
    projection: () => { setHTML("projDate", `${W(v("goal"))} goal by ${fmt(steady())}`); setHTML("paceLabel", `Lose ${paceTxt()} per week`);
      setHTML("paceSub", A.pace === 0.75 ? "Steady · recommended weight loss pace" : A.pace < 0.75 ? "Gentle pace" : "Active pace");
      setHTML("paceMin", `Slower · ${paceNum(0.5)} ${unitW()} per week`); setHTML("paceMax", `Faster · ${paceNum(1)} ${unitW()} per week max`); },
    walking: () => setHTML("walkLabel", ["Less than 20 minutes", "Up to 1 hour", "2h and more"][A.walk]),
    name: () => setBtn(A.name.trim().length > 0),
    email: () => { const val = A.email, at = val.indexOf("@"); let h = "";
      if (at > 0 && val.indexOf(".", at) < 0) { const dom = val.slice(at + 1); h = ["gmail.com", "yahoo.com", "outlook.com"].filter(d => d.indexOf(dom) === 0).slice(0, 2).map(d => `<button data-act="suggest" data-v="${esc(val.slice(0, at + 1) + d)}">${esc(val.slice(0, at + 1) + d)}</button>`).join(""); }
      const typo = /@(gmial|gmai|gamil|gnail)\.com$/i.test(val);
      if (typo) h = `<button data-act="suggest" data-v="${esc(val.replace(/@.*/, "@gmail.com"))}">Did you mean ${esc(val.replace(/@.*/, "@gmail.com"))}?</button>`;
      setHTML("suggest", h); }
  };
  const sync = () => { const f = SYNC[cur().type]; if (f) f(); };

  const MOUNT = {
    loader: () => { let pct = 0; const arc = $("#ringArc"), txt = $("#ringPct"), rows = $$(".lrow"), at = [18, 42, 66, 90];
      const t = setInterval(() => { pct++; arc.setAttribute("stroke-dashoffset", (483.8 * (1 - pct / 100)).toFixed(1)); txt.textContent = pct + "%";
        rows.forEach((r, i) => r.classList.toggle("is-on", pct >= at[i]));
        if (pct >= 100) { clearInterval(t); later(next, 600); } }, 55); timers.push(t); },
    signature: () => { const c = $("#pad"), r = c.getBoundingClientRect(), dpr = window.devicePixelRatio || 1; c.width = r.width * dpr; c.height = r.height * dpr;
      const x = c.getContext("2d"); x.scale(dpr, dpr); x.lineWidth = 2; x.lineCap = "round"; x.lineJoin = "round"; x.strokeStyle = "#0b3e53"; let down = false;
      const pos = e => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
      c.addEventListener("pointerdown", e => { down = true; c.setPointerCapture(e.pointerId); x.beginPath(); x.moveTo.apply(x, pos(e)); });
      c.addEventListener("pointermove", e => { if (!down) return; x.lineTo.apply(x, pos(e)); x.stroke(); });
      ["pointerup", "pointercancel"].forEach(n => c.addEventListener(n, () => { down = false; })); },
    scratch: () => { if (state.scratched) runCountdown(); },
    paywall: s => { tick(); if (s.sheet === "pay") later(() => { setHTML("methods", methods()); }, 320); }
  };
  function runCountdown() { let n = 4; const el = $("#countdown"); const t = setInterval(() => { n--; if (el) el.textContent = n; if (n <= 0) { clearInterval(t); next(); } }, 700); timers.push(t); }
  function tick() { if (!state.timerEnd) return; const rem = Math.max(0, state.timerEnd - Date.now()), m = String(Math.floor(rem / 60000)).padStart(2, "0"), sec = String(Math.floor(rem / 1000) % 60).padStart(2, "0");
    $$("[data-timer]").forEach(e => { e.textContent = m + ":" + sec; }); $$("[data-tm]").forEach(e => { e.textContent = m; }); $$("[data-ts]").forEach(e => { e.textContent = sec; }); }
  setInterval(tick, 1000);

  /* ---------- 7. Actions ---------- */
  function goto(id) { const k = STEPS.findIndex(s => s.id === id); if (k >= 0) { const keep = cur().type === "paywall" && STEPS[k].type === "paywall"; state.i = k; render(keep); } }
  function next() { if (state.i < STEPS.length - 1) { const keep = cur().type === "paywall" && STEPS[state.i + 1].type === "paywall"; state.i++; render(keep); } }
  function prev() { if (state.i > 0) { const keep = cur().type === "paywall" && STEPS[state.i - 1].type === "paywall"; state.i--; render(keep); } }
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 2600); }
  const paid = () => { state.scratched = true; goto("48"); };

  const ACT = {
    next, back: prev, noop: () => {},
    goto: el => goto(el.dataset.id),
    toast: el => toast(el.dataset.msg),
    pick: el => { const s = cur(), i = +el.dataset.i, multi = s.multi || s.type === "landing"; let sel = (state.sel[s.id] || []).slice();
      if (!multi) { state.sel[s.id] = [i]; render(true);
        if (s.key === "gender" && s.options[i].label !== D.gender) toast("Prototype: the next screens follow the Female path.");
        if (!s.confirm) later(next, 280); return; }
      if (s.exclusive != null && i === s.exclusive) sel = sel.includes(i) ? [] : [i];
      else { sel = sel.filter(x => x !== s.exclusive); sel = sel.includes(i) ? sel.filter(x => x !== i) : sel.concat(i); }
      state.sel[s.id] = sel; render(true); },
    units: el => { A.units = el.dataset.u; render(true); },
    consent: () => { A.consent = !A.consent; render(true); },
    suggest: el => { A.email = el.dataset.v; state.emailErr = ""; render(true); },
    sendplan: () => { if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(A.email.trim())) { state.emailErr = "Enter a valid email, like name@example.com"; render(true); const f = $("#emailField"); if (f) f.focus(); return; } state.emailErr = ""; next(); },
    clearsign: () => { const c = $("#pad"); c.getContext("2d").clearRect(0, 0, c.width, c.height); },
    scratch: () => { if (state.scratched) return; state.scratched = true; $("#scratch").classList.add("is-open");
      const c = $("#scratch .scard"); if (c) c.setAttribute("aria-label", "60% off your Personal Plan. Applied automatically at checkout"); runCountdown(); },
    plan: el => { state.plan = el.dataset.id; setHTML("plans", F.plans.map(planCard).join("")); setHTML("renewLine", renewLine()); setHTML("ctaPrice", ctaPrice()); if (cur().sheet) renderOverlay(cur(), true); },
    checkout: () => goto("46"),
    pay: el => { el.classList.add("is-loading"); later(paid, 800); },
    paycard: () => { const c = state.card, d = c.num.replace(/\D/g, ""), bad = { num: d.length < 12, exp: !/^\d{2} \/ \d{2}$/.test(c.exp), cvc: c.cvc.length < 3 };
      $$("[data-card]").forEach(i => i.classList.toggle("is-err", bad[i.dataset.card]));
      if (bad.num || bad.exp || bad.cvc) return toast("Fill in the card number, expiry and CVC.");
      if (/0002$/.test(d)) return goto("46c"); later(paid, 500); },
    newcard: () => { state.card = { num: "", exp: "", cvc: "" }; goto("46b"); },
    emailplan: () => { goto("45"); toast("Sent to " + mail() + ". The price is held for 24 hours."); }
  };

  function onInput(e) {
    const el = e.target;
    if (el.dataset.card) { const k = el.dataset.card; let val = el.value.replace(/\D/g, "");
      if (k === "num") { val = val.slice(0, 16).replace(/(.{4})/g, "$1 ").trim(); el.value = val; if (val.replace(/ /g, "").length === 16) { const n = $('[data-card="exp"]'); if (n) n.focus(); } }
      if (k === "exp") { val = val.slice(0, 4); if (val.length > 2) val = val.slice(0, 2) + " / " + val.slice(2); el.value = val; if (val.length === 7) { const n = $('[data-card="cvc"]'); if (n) n.focus(); } }
      if (k === "cvc") { val = val.slice(0, 4); el.value = val; }
      state.card[k] = val; el.classList.remove("is-err"); return; }
    const k = el.dataset.in; if (!k) return;
    const n = el.value === "" ? "" : Number(el.value.replace(",", "."));
    if (k === "name" || k === "email") { A[k] = el.value; if (k === "email" && state.emailErr) { state.emailErr = ""; el.classList.remove("is-err"); setHTML("emailErr", ""); } }
    else if (k === "ft" || k === "inch") { const ft = Number(($('[data-in="ft"]') || {}).value || 0), inch = Number(($('[data-in="inch"]') || {}).value || 0); A.cm = ft ? (ft * 12 + inch) * 2.54 : ""; }
    else if (k === "weight" || k === "goal") A[k] = n === "" || isNaN(n) ? "" : (metric() ? n : n / LB);
    else A[k] = isNaN(n) ? "" : n;
    sync();
  }

  /* ---------- 8. Render and chrome ---------- */
  const LABEL = { changed: "Changed", new: "New", moved: "Moved", removed: "Removed", progress: "Progress only", unchanged: "Unchanged", spec: "Spec" };
  const tag = st => `<span class="tag tag--${st}">${LABEL[st]}</span>`;

  function renderOverlay(s, keep) {
    const o = $("#overlay");
    if (!s.sheet) { o.hidden = true; o.innerHTML = ""; $("#phone").classList.remove("is-dim"); return; }
    $("#phone").classList.add("is-dim");
    o.hidden = false; o.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetTitle" tabindex="-1"${keep ? ' style="animation:none"' : ""}>${SHEET[s.sheet]()}</div>`;
    if (keep && s.sheet === "pay") setHTML("methods", methods());
    if (!keep) o.firstElementChild.focus({ preventScroll: true });      // a sheet takes the focus when it opens
    tick();
  }

  function renderNotes(s) {
    const el = $("#notesBody"), L = state.lang, st = F.stages[s.stage - 1];
    $("#app").classList.toggle("notes-off", L === "off");
    if (L === "off") { el.innerHTML = `<p class="notes__empty">Notes are off. Choose On above to read them.</p>`; return; }
    const card = n => `<article class="note note--${n.status}"><div class="tagrow">${tag(n.status)}<span class="hyp">${n.tags}</span></div>${n.title ? `<div class="note__title">${n.title}</div>` : ""}
      <div class="note__lang"><h4>What changed</h4><p>${n.en[0]}</p><h4>Why</h4><p>${n.en[1]}</p></div></article>`;
    const EMPTY = { progress: s.stepper ? "Only the progress bar changed: four steps instead of five, because one screen is removed."
        : "Only the progress indicator changed: named sections instead of “x/46” (H7). The question and answers are the same as today.",
      unchanged: "Same as in the current flow." };
    const list = (s.notes || []).map(id => card(F.notes[id])).join("");
    const empty = EMPTY[s.status] && !(s.notes || []).some(id => F.notes[id].status !== "removed" && F.notes[id].status !== "spec")
      ? `<p class="notes__empty">${EMPTY[s.status]}</p>` : "";
    el.innerHTML = `<div class="notes__head"><div class="tagrow">${tag(s.status)}<span class="hyp">${s.tags}</span></div>
      <h2>${s.id} · ${esc(s.name)}</h2><p>${s.was === "—" ? "New — not in the current flow" : "Current flow: " + s.was}</p>
      <p class="notes__stage"><b>Stage ${st.n} · ${st.t}.</b> Now: ${st.now}</p></div>${empty}${list}`;
    $("#notes").scrollTop = 0;
  }

  function renderNav() {
    const el = $("#steps"); let h = "", stage = 0;
    STEPS.forEach((s, i) => { if (s.stage !== stage) { stage = s.stage; h += `<h3>${stage} · ${F.stages[stage - 1].t}</h3>`; }
      h += `<button data-go="${i}" class="${i === state.i ? "is-on" : ""}"><i class="dot dot--${s.status}"></i><span class="num">${s.id}</span><span>${esc(s.name)}</span></button>`; });
    el.innerHTML = h; const on = $(".is-on", el); if (on && on.scrollIntoView) on.scrollIntoView({ block: "nearest" });
    $("#counter").textContent = String(state.i + 1).padStart(2, "0") + " / " + STEPS.length;
    $$("#segLang button").forEach(b => b.classList.toggle("is-on", b.dataset.lang === state.lang));
  }

  /* Simulated browser AutoFill for the email field: one tap fills the example address. System UI, not part of the product. */
  let afOff = false;                                         // "Type another address" was chosen
  const af = $("#autofill");
  const closeAf = () => { af.hidden = true; af.innerHTML = ""; };
  const openAf = () => { af.innerHTML = `<div class="af__sheet" role="dialog" aria-label="AutoFill"><i class="grabber"></i>
      <p class="af__cap">AutoFill · simulated in the prototype</p>
      <button class="af__row" data-af="use"><span class="af__ic">@</span><span class="af__txt"><b>${esc(D.email)}</b><small>Saved email</small></span><em>Use</em></button>
      <button class="af__alt" data-af="type">Type another address</button></div>`; af.hidden = false; };
  $("#phone").addEventListener("focusin", e => { if (e.target.id === "emailField" && !e.target.value && !afOff) { e.target.blur(); openAf(); } });
  af.addEventListener("click", e => { const b = e.target.closest("[data-af]");
    if (!b) { if (e.target === af) closeAf(); return; }
    if (b.dataset.af === "use") { A.email = D.email; state.emailErr = ""; closeAf(); render(true); }
    else { afOff = true; closeAf(); const f = $("#emailField"); if (f) f.focus(); } });

  function render(keep) {
    clearTimers(); closeAf();
    const s = cur(), sc = $("#screen"), top = keep ? sc.scrollTop : 0;
    $("#phone").className = "phone" + (s.type === "loader" ? " phone--loader" : "");
    sc.innerHTML = S[s.type](s); sc.scrollTop = top;
    renderOverlay(s, false); renderNotes(s); renderNav(); sync();
    if (MOUNT[s.type]) MOUNT[s.type](s);
    sc.classList.remove("is-long");                          // a screen that scrolls keeps 24px under its last block
    if (sc.scrollHeight > sc.clientHeight + 1) { sc.classList.add("is-long"); sc.scrollTop = top; }
    try { history.replaceState(null, "", "#" + s.id); } catch (e) { /* file:// in some browsers */ }
  }

  /* events */
  $("#phone").addEventListener("click", e => {
    const el = e.target.closest("[data-act]");
    if (!el) { if (e.target === $("#overlay")) { const sh = cur().sheet || ""; goto(sh.indexOf("exit") === 0 ? "45" : "47"); } return; }
    if (el.tagName === "A") e.preventDefault();
    if (el.disabled) return;
    const f = ACT[el.dataset.act]; if (f) f(el);
  });
  $("#phone").addEventListener("input", e => { if (!af.hidden) closeAf(); onInput(e); });
  $("#steps").addEventListener("click", e => { const b = e.target.closest("[data-go]"); if (b) { state.i = +b.dataset.go; setOpen(false, false); render(); } });
  $("#segLang").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { state.lang = b.dataset.lang; renderNotes(cur()); renderNav(); } });
  $("#btnPrev").addEventListener("click", prev);
  $("#btnNext").addEventListener("click", next);
  $("#btnRestart").addEventListener("click", () => {      // clear the answers; keep the notes switch
    const f = JSON.parse(FRESH); Object.assign(A, f.a);
    Object.assign(state, { i: 0, plan: f.plan, timerEnd: 0, sel: {}, card: f.card, emailErr: "", scratched: false }); afOff = false;
    setOpen(false, false); render();
  });

  /* Drawers. Narrow windows: the step list slides in from the left. Phones: the notes and every switch sit in one bottom panel behind one button. */
  const isOpen = id => $(id).classList.contains("is-open");
  function setOpen(panel, steps) {
    $("#notes").classList.toggle("is-open", panel); $("#steps").classList.toggle("is-open", steps);
    $("#scrim").hidden = !(panel || steps); $("#btnPanel").setAttribute("aria-expanded", String(panel));
  }
  $("#btnSteps").addEventListener("click", () => setOpen(false, !isOpen("#steps")));
  $("#btnPanel").addEventListener("click", () => setOpen(!isOpen("#notes"), false));
  $("#btnStepsM").addEventListener("click", () => setOpen(false, true));
  $("#btnPanelClose").addEventListener("click", () => setOpen(false, false));
  $("#scrim").addEventListener("click", () => setOpen(false, false));
  const phone = window.matchMedia("(max-width: 699px)");
  const place = () => {                                      // the same controls live in the top bar on wide windows and in the panel on phones
    if (phone.matches) { $("#tools").prepend($("#ctlLang")); $("#toolbtns").prepend($("#btnPrev"), $("#btnNext")); $("#toolbtns").append($("#btnRestart")); }
    else { $("#controls").prepend($("#ctlLang")); $("#navbtns").prepend($("#btnPrev")); $("#navbtns").append($("#btnNext"), $("#btnRestart")); setOpen(false, isOpen("#steps")); }
  };
  if (phone.addEventListener) phone.addEventListener("change", place); else phone.addListener(place);
  place();
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !af.hidden) { closeAf(); return; }
    if (e.key === "Escape" && (isOpen("#notes") || isOpen("#steps"))) { setOpen(false, false); return; }
    if (e.key === "Escape" && cur().sheet) { const x = $("#overlay .x"); if (x) x.click(); return; }      /* Esc closes a sheet, like its ✕ */
    if (e.key === "Enter" && e.target.tagName === "INPUT" && e.target.closest("#screen")) {      // Enter in a field does what the pinned button does
      const b = $("#screen .cta .btn"); if (b && !b.disabled) { e.preventDefault(); b.click(); } return; }
    if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; if (e.key === "ArrowRight") next(); if (e.key === "ArrowLeft") prev(); });

  /* iPhone frame: scale the whole device to the space the stage has */
  let scale = 1;
  const fit = () => { const st = $("#stage"), box = $("#fit"), dev = $("#device");
    if (window.matchMedia("(max-width: 479px)").matches) { scale = 1; box.style.width = box.style.height = dev.style.transform = ""; return; }
    const cs = getComputedStyle(st), hint = $(".hint"), hh = hint && hint.offsetHeight ? hint.offsetHeight + 12 : 0;
    const w = st.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 8, h = st.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - hh;
    scale = Math.max(.5, Math.min(1, w / 418, h / 872));
    dev.style.transform = scale === 1 ? "" : "scale(" + scale + ")"; box.style.width = 418 * scale + "px"; box.style.height = 872 * scale + "px"; };
  if (window.ResizeObserver) new ResizeObserver(fit).observe($("#stage")); else window.addEventListener("resize", fit);
  fit();

  /* On a phone the keyboard covers the bottom of the page. Size the app to the visible area, so the pinned button stays above the keyboard. */
  const vv = window.visualViewport, rootEl = document.documentElement;
  const keyboard = () => {
    if (!window.matchMedia("(max-width: 479px)").matches) { rootEl.style.removeProperty("--vvh"); rootEl.style.removeProperty("--vvy"); return; }
    rootEl.style.setProperty("--vvh", Math.round(vv.height) + "px"); rootEl.style.setProperty("--vvy", Math.round(vv.offsetTop) + "px");
    reveal();
  };
  /* Keep the focused field visible between the sticky header and the pinned button. iOS does not do this for a field inside a scrolling block,
     and the keyboard finishes opening after focus, so check again after layout settles. */
  const reveal = () => {
    const a = document.activeElement, sc = $("#screen");
    if (!a || !/INPUT|TEXTAREA/.test(a.tagName) || !sc || !sc.contains(a)) return;
    requestAnimationFrame(() => {
      const r = a.getBoundingClientRect(), s = sc.getBoundingClientRect(), hd = $(".hd", sc), cta = $(".cta", sc);
      const top = (hd ? hd.getBoundingClientRect().bottom : s.top) + 12;
      const bottom = Math.min(s.bottom, cta && !cta.contains(a) ? cta.getBoundingClientRect().top : s.bottom) - 12;
      if (r.top >= top && r.bottom <= bottom) return;
      sc.scrollTop += r.top - top - Math.max(0, (bottom - top - r.height) / 3);   // the field sits in the upper third of the free space
    });
  };
  $("#phone").addEventListener("focusin", () => { if (window.matchMedia("(max-width: 479px)").matches) [0, 150, 400, 700].forEach(t => setTimeout(reveal, t)); });
  if (vv) { vv.addEventListener("resize", keyboard); vv.addEventListener("scroll", keyboard); keyboard(); }

  /* a mouse can drag the carousels sideways, like a swipe */
  $("#phone").addEventListener("pointerdown", e => { const c = e.pointerType === "mouse" && e.target.closest(".carousel"); if (!c) return;
    const x0 = e.clientX, s0 = c.scrollLeft; c.style.scrollSnapType = "none";
    const move = ev => { c.scrollLeft = s0 - (ev.clientX - x0) / scale; };
    const up = () => { document.removeEventListener("pointermove", move); document.removeEventListener("pointerup", up); c.style.scrollSnapType = ""; };
    document.addEventListener("pointermove", move); document.addEventListener("pointerup", up); });

  const fromHash = () => STEPS.findIndex(s => s.id === location.hash.slice(1));
  window.addEventListener("hashchange", () => { const i = fromHash(); if (i >= 0 && i !== state.i) { state.i = i; render(); } });
  const start = fromHash();
  if (start >= 0) state.i = start;
  const q = new URLSearchParams(location.search);
  if (q.get("notes") === "off") state.lang = "off";
  render();
})();
