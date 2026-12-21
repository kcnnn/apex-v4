const el = (id) => document.getElementById(id),
  modal = el("modal"),
  scene = el("scene"),
  video = el("video");
const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const icon = (n) => '<i data-lucide="' + n + '"></i>',
  icons = () => lucide.createIcons();
const steps = [
  [
    "Check for hazards",
    "Stay outside unsafe areas. Look for structural movement, standing water, exposed wiring and sagging ceilings from a safe position. Stop and seek qualified help if there’s any doubt.",
    "Record access limits. Never enter a hazardous area for a photo.",
  ],
  [
    "Capture the room",
    "Take a wide photo from a safe doorway. Include fixed features so a reviewer can locate the damage. Record when the occupant first noticed it.",
    "Include a doorway or window and the entire affected surface. Avoid faces and personal paperwork.",
  ],
  [
    "Document the damage",
    "Take a closer photo of the affected area from a safe position. Include the edges of the damage and some undamaged material for comparison.",
    "Take one context shot, then a detail of each distinct mark. Keep clear of loose or sagging material.",
  ],
  [
    "Measure materials",
    "Use HOVER for room dimensions. For damaged door casing or baseboard, record the affected length, face width or height, thickness and profile. For other materials, record the damaged extent. Only measure where safe.",
    "Record each surface separately. Only use a scale if safe. Never infer dimensions from an unscaled image.",
  ],
  [
    "Check nearby areas",
    "From safe locations, photograph adjoining surfaces and rooms. Note visible changes and any areas you couldn’t access.",
    "Follow the visible extent to its boundary. Include an unaffected area for comparison.",
  ],
  [
    "Review the claim",
    "Check the address, reported loss, dates, photo labels, measurements and access limits. Keep occupant statements separate from observations.",
    "Review every caption and identify missing evidence. Leave cause, coverage and repair decisions to qualified reviewers.",
  ],
];
let db,
  claimsData = [],
  c,
  source = "demo",
  stream,
  voice = false,
  rec,
  enabled = false,
  ai = false,
  timer,
  serial = 0,
  facing = "environment";
function toast(t) {
  clearTimeout(timer);
  el("toast").textContent = t;
  timer = setTimeout(() => (el("toast").textContent = ""), 3800);
}
function popup(title, body) {
  modal.innerHTML =
    '<div class="row"><h2 class="grow">' +
    esc(title) +
    '</h2><button class="plain" title="Close" onclick="modal.close()">' +
    icon("x") +
    "</button></div>" +
    body;
  icons();
  modal.showModal();
  modal.scrollTop = 0;
}
function button(label, action, style = "") {
  return (
    '<button class="' +
    style +
    '" onclick="' +
    action +
    '">' +
    esc(label) +
    "</button>"
  );
}
function form(title, fields, submit, save = "Save", extra = "") {
  popup(
    title,
    "<form>" +
      fields +
      '<button class="green">' +
      save +
      "</button></form>" +
      extra,
  );
  modal.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    modal.close();
    submit(d);
  };
}
function field(label, k, v = "", type = "text") {
  return (
    "<label>" +
    label +
    '<input name="' +
    k +
    '" type="' +
    type +
    '" maxlength="120" value="' +
    esc(v) +
    '" ' +
    (type === "text" ? 'required pattern=".*[^ ].*"' : "") +
    "></label>"
  );
}
function save() {
  if (!db) return toast("Storage unavailable. Export before closing.");
  const tx = db.transaction("data", "readwrite");
  tx.onabort = () => toast("Save failed. Export before closing.");
  tx.objectStore("data").put({ claimsData, id: c.id }, "saved");
}
function makeClaim(values) {
  return {
    ...values,
    id: crypto.randomUUID(),
    room: "Living room",
    step: 0,
    items: [],
    date: new Date().toLocaleDateString(),
  };
}
function frame(element, zoom = 1, x = 0.5, y = 0.5) {
  const w = element.videoWidth || element.naturalWidth,
    h = element.videoHeight || element.naturalHeight;
  if (!w || !h) throw Error();
  const canvas = document.createElement("canvas"),
    ratio = Math.min(1, 1600 / Math.max(w, h));
  canvas.width = w * ratio;
  canvas.height = h * ratio;
  canvas
    .getContext("2d")
    .drawImage(
      element,
      (w - w / zoom) * x,
      (h - h / zoom) * y,
      w / zoom,
      h / zoom,
      0,
      0,
      canvas.width,
      canvas.height,
    );
  return canvas.toDataURL("image/jpeg", 0.87);
}
async function init() {
  await scene.decode();
  try {
    let data = await new Promise((resolve, reject) => {
      const r = indexedDB.open("apex-live", 1);
      r.onerror = reject;
      r.onupgradeneeded = () => r.result.createObjectStore("data");
      r.onsuccess = () => {
        db = r.result;
        const q = db.transaction("data").objectStore("data").get("saved");
        q.onerror = reject;
        q.onsuccess = () => resolve(q.result);
      };
    });
    if (data) {
      claimsData = data.claimsData;
      c = claimsData.find((v) => v.id === data.id);
    }
  } catch {}
  if (!c) {
    c = makeClaim({
      address: "1248 Maplewood Drive",
      claim: "CLM-2026-0842",
      loss: "Water damage",
      incident: "",
      sample: true,
    });
    c.step = 2;
    claimsData.push(c);
    ["Room overview", "Ceiling staining", "Peeling paint"].forEach((title, i) =>
      add(
        title,
        frame(scene, [1, 1.65, 3.4][i], 0.48, [0, 0.14, 0.24][i]),
        "Demo",
        i ? 2 : 1,
        false,
      ),
    );
    save();
  }
  resetSource();
  render();
  enabled = await fetch("/config")
    .then((r) => r.json())
    .then((d) => d.enabled)
    .catch(() => false);
}
function render() {
  prepare();
  el("address").textContent = c.address;
  el("details").innerHTML =
    icon("hash") +
    esc(c.claim) +
    "<b></b>" +
    icon(c.loss.includes("Water") ? "droplets" : "house") +
    esc(c.loss) +
    "<b></b>" +
    icon("calendar-days") +
    esc(c.date);
  el("room").innerHTML = icon("map-pin") + esc(c.room) + icon("chevron-down");
  el("badge").textContent = {
    demo: "Demo view",
    camera: "Live",
    upload: "Photo",
    empty: "Start camera",
  }[source];
  el("badge").innerHTML += icon("chevron-down");
  el("badge").onclick = sources;
  el("badge").style.cursor = "pointer";
  el("segments").innerHTML = steps
    .map(
      (s, i) =>
        '<button title="' +
        s[0] +
        '" class="' +
        (i <= c.step ? "done" : "") +
        '" onclick="move(' +
        i +
        ')"></button>',
    )
    .join("");
  el("back").disabled = !c.step;
  el("step").textContent = "Step " + (c.step + 1) + " of " + steps.length;
  el("heading").textContent = steps[c.step][0];
  el("suggestions").innerHTML =
    (c.step === 3
      ? button("Add measurement", "materialForm()")
      : button("What’s missing?", "handle('What is missing?')")) +
    button(c.step === 5 ? "View report" : "Next step →", "go(1)");
  el("speaker").innerHTML = icon(voice ? "volume-2" : "volume-x");
  el("mode").textContent = ai
    ? "AI on · Sends a frame per question"
    : "Built-in guide · Voice commands";
  evidence();
  reply(
    c.sample && c.room === "Living room" && c.step === 2 && source === "demo"
      ? "In this sample, the ceiling shows staining and peeling paint. Capture a close-up of the peeling area, keeping the edge of the stain in frame."
      : c.step === 5
        ? summary()
        : c.step === 0
          ? steps[0][1]
          : c.room + " · " + steps[c.step][1],
  );
}
function evidence() {
  toolbar();
  el("count").textContent = c.items.length;
  el("items").innerHTML =
    c.items
      .map(
        (a, i) =>
          '<button onclick="inspect(' +
          i +
          ')">' +
          (a.photo
            ? '<img alt="" src="' + a.photo + '">'
            : "<span>" + icon("notebook-pen") + "</span>") +
          "<div>" +
          esc(a.title) +
          "</div></button>",
      )
      .join("") +
    '<button class="add" onclick="el(\'upload\').click()">' +
    icon("image-plus") +
    "Upload photo</button>";
  icons();
}
function add(title, photo = "", kind = "Note", step = c.step, update = true) {
  c.items.push({
    id: uid(),
    title,
    photo,
    kind,
    step,
    room: c.room,
    time: new Date().toLocaleString(),
  });
  if (update) {
    save();
    evidence();
    el("items").scrollLeft = el("items").scrollWidth;
    toast("Evidence saved · " + c.room);
  }
}
function note() {
  form(
    "Add note",
    "<label>" +
      esc(c.room) +
      '<textarea autofocus required name="note" placeholder="Observation, measurement or reported information"></textarea></label>',
    (d) => add(d.note),
    "Save note",
  );
}
function meta(a) {
  return esc([a.kind, a.room, steps[a.step][0], a.time].join(" · "));
}
function photo(a) {
  return a.photo ? '<img alt="Evidence" src="' + a.photo + '">' : "";
}
function inspect(i) {
  if (c.items[i].material) return materialForm(i);
  const a = c.items[i];
  form(
    "Evidence " + (i + 1),
    photo(a) +
      "<p>" +
      meta(a) +
      '</p><label>Caption or note<textarea required name="title">' +
      esc(a.title) +
      "</textarea></label>" +
      field("Room or area", "room", a.room),
    (d) => {
      for (const f of c.findings) if (f.refs.includes(a.id)) f.changed = true;
      Object.assign(a, d);
      save();
      evidence();
    },
    "Save changes",
    button("Link to finding", "finding(-1,'" + a.id + "')") +
      button("Remove evidence", "removeItem(" + i + ")"),
  );
}
function removeItem(i) {
  if (confirm("Remove this evidence permanently?")) {
    c.items.splice(i, 1);
    modal.close();
    save();
    evidence();
  }
}
function report() {
  popup(
    "APEX Live · Draft report",
    "<p>" +
      (c.sample ? "SAMPLE CLAIM · Simulated images<br>" : "") +
      esc(c.address) +
      "<br>Claim " +
      esc(c.claim) +
      " · " +
      esc(c.loss) +
      "<br>Loss date " +
      esc(c.incident || "unverified") +
      " · Inspected " +
      esc(c.date) +
      "</p><p>For inspector review. No determination of cause or coverage. Images are compressed working copies.</p>" +
      reportSection() +
      "<h2>Evidence (" +
      c.items.length +
      ")</h2>" +
      c.items
        .map(
          (a, i) =>
            "<article><strong>" +
            (i + 1) +
            " · " +
            esc(a.room) +
            "</strong><br>" +
            esc(a.title) +
            "<br><small>" +
            meta(a) +
            "</small>" +
            photo(a) +
            "</article>",
        )
        .join("") +
      "<p>Steps without linked evidence<br>" +
      steps
        .filter((s, i) => !c.items.some((a) => a.step === i))
        .map((s) => s[0])
        .join(", ") +
      "</p>" +
      button("Print / Save PDF", "window.print()", "green"),
  );
}
function claims() {
  popup(
    "Inspections",
    "<p>Saved in this browser only. Use fictional data for testing.</p>" +
      button("+ New inspection", "editClaim(true)", "green") +
      claimsData
        .map((a, i) =>
          button(
            (a.sample ? "Demo · " : "") + a.claim + " · " + a.address,
            "selectClaim(" + i + ")",
          ),
        )
        .join("") +
      button("Delete current inspection", "deleteClaim()"),
  );
}
function deleteClaim() {
  if (
    !confirm(
      "Permanently delete this inspection and its evidence from this browser?",
    )
  )
    return;
  claimsData.splice(claimsData.indexOf(c), 1);
  if (claimsData.length) selectClaim(0);
  else {
    if (db) db.transaction("data", "readwrite").objectStore("data").clear();
    location.reload();
  }
}
function selectClaim(i) {
  stopLive();
  modal.close();
  rec?.abort();
  ai = false;
  c = claimsData[i];
  resetSource();
  save();
  render();
}
function editClaim(fresh) {
  const a = fresh ? {} : c;
  form(
    fresh ? "New inspection" : "Claim details",
    (a.sample
      ? "<p>Demo claim. Start a new inspection for a separate record.</p>"
      : "") +
      field("Property address", "address", a.address) +
      field("Claim reference", "claim", a.claim) +
      field("Reported damage type", "loss", a.loss) +
      field("Date of loss (optional)", "incident", a.incident, "date") +
      field("Room or area", "room", a.room || "Living room"),
    (d) => {
      if (fresh) {
        claimsData.push({ ...makeClaim(d), room: d.room });
        selectClaim(claimsData.length - 1);
      } else {
        Object.assign(c, d);
        prepare();
        save();
        render();
      }
    },
  );
}
function changeRoom() {
  form("Current location", field("Room or area", "room", c.room), (d) => {
    c.room = d.room.trim();
    prepare();
    save();
    render();
  });
}
function stepsList() {
  popup(
    "Inspection steps",
    steps
      .map((s, i) =>
        button(
          i + 1 + ". " + s[0],
          "move(" + i + ")",
          i === c.step ? "green" : "",
        ),
      )
      .join(""),
  );
}
function move(i) {
  modal.close();
  c.step = i;
  save();
  render();
}
function go(n) {
  if (c.step + n > 5) report();
  else move(Math.max(0, c.step + n));
}
function stop() {
  watching = false;
  el("quality").textContent = "";
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  video.srcObject = null;
  video.hidden = true;
}
function resetSource() {
  stop();
  source = c.sample ? "demo" : "empty";
  scene.src = "/demo.png";
  scene.hidden = !c.sample;
  el("shutter").innerHTML = icon("camera");
}
function sources() {
  popup(
    "Camera and photos",
    "<p>Switch to your device camera for live inspection. Only snapshots are saved. Uploading a photo adds it to evidence and displays it in the viewer.</p>" +
      button(
        stream ? "Switch front / rear camera" : "Start camera",
        "camera()",
        "green",
      ) +
      button("Upload photo", "modal.close();el('upload').click()") +
      button(
        c.sample ? "Return to demo" : "Close viewer source",
        "modal.close();resetSource();render()",
      ),
  );
}
async function camera() {
  modal.close();
  let claim = c;
  try {
    if (stream) {
      facing = facing === "environment" ? "user" : "environment";
      stop();
    }
    let live = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: facing }, width: { ideal: 1920 } },
    });
    if (c !== claim) {
      live.getTracks().forEach((t) => t.stop());
      return;
    }
    stop();
    stream = live;
    video.srcObject = stream;
    video.hidden = false;
    scene.hidden = true;
    source = "camera";
    render();
    stream.getVideoTracks()[0].onended = () => {
      resetSource();
      render();
      toast("Camera disconnected");
    };
  } catch {
    if (!stream && source === "camera") {
      resetSource();
      render();
    }
    toast("Camera unavailable. Check permissions or upload a photo.");
  }
}
function expandView() {
  el("viewer").classList.toggle("expanded");
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") el("viewer").classList.remove("expanded");
});
window.addEventListener("pagehide", stop);
function currentFrame() {
  if (source === "empty") throw Error();
  return frame(stream ? video : scene);
}
function capture() {
  if (source === "empty") return camera();
  try {
    add(
      "Photo " + (c.items.length + 1),
      currentFrame(),
      source === "demo" ? "Demo" : stream ? "Camera" : "Uploaded copy",
    );
    el("viewer").animate([{ opacity: 0.45 }, { opacity: 1 }], 250);
  } catch {
    toast("Wait for the camera to start");
  }
}
el("upload").onchange = async (e) => {
  let file = e.target.files[0],
    claim = c;
  if (!file) return;
  e.target.value = "";
  const img = new Image();
  img.src = URL.createObjectURL(file);
  try {
    await img.decode();
    if (c !== claim) return;
    const jpeg = frame(img);
    stop();
    source = "upload";
    scene.src = jpeg;
    scene.hidden = false;
    render();
    add(file.name, jpeg, "Upload");
  } catch {
    toast("Try a JPEG or PNG photo.");
  } finally {
    URL.revokeObjectURL(img.src);
  }
};
function speak(msg) {
  if (window.speechSynthesis) {
    speechSynthesis.cancel();
    if (voice) speechSynthesis.speak(new SpeechSynthesisUtterance(msg));
  }
}
function reply(msg) {
  serial++;
  el("conversation").textContent = msg;
  el("conversation").scrollTop = 0;
  speak(msg);
}
function toggleAudio() {
  voice = !voice;
  el("speaker").innerHTML = icon(voice ? "volume-2" : "volume-x");
  icons();
  speak(el("conversation").textContent);
}
function help() {
  popup(
    "Guide settings",
    "<p>Tap the microphone for one question at a time. Your browser may send audio to its speech provider. Use the keyboard for text. The speaker toggles spoken replies.</p><p>Try “Take a photo”, “Next step”, “Previous step”, “Add note staining near window”, “Add measurement” or “View report”.</p><p>The built-in guide uses checklist rules and cannot see your camera. Demo photos are AI-generated.</p>" +
      (enabled
        ? "<p>AI guidance sends your question, current frame, room, loss type, step, recent conversation, evidence excerpts, findings and plan gaps to OpenAI for each non-command question. Use test data only. Verify all suggestions.</p>" +
          button(
            ai ? "Disable AI" : "Enable AI with frame sharing",
            "ai=!ai;watching=false;modal.close();render()",
            "green",
          )
        : "<p>AI frame review is off. The server needs OPENAI_API_KEY to enable it.</p>") +
      liveOptions() +
      "<p>Stay clear of hazards. Keep original evidence separately. This prototype saves working copies in this browser.</p>",
  );
}
function ask() {
  form(
    "Ask APEX",
    '<textarea autofocus required name="q" maxlength="1000" placeholder="Ask a question or type a command…"></textarea><p>Try “What’s missing?”, “What did the prior report say?” or “Switch to bedroom”.</p>',
    (d) => handle(d.q),
    "Send",
  );
}
function listen() {
  if (rec) {
    hands = false;
    rec.stop();
    return;
  }
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Speech) {
    hands = false;
    toast("Speech recognition unavailable. Type your question.");
    return ask();
  }
  window.speechSynthesis?.cancel();
  const activeClaim = c;
  const r = (rec = new Speech());
  r.lang = "en-US";
  r.onresult = (e) => {
    if (activeClaim !== c || document.hidden) return;
    voice = true;
    el("speaker").innerHTML = icon("volume-2");
    icons();
    handle(e.results[0][0].transcript);
  };
  r.onerror = (e) => {
    if (e.error === "aborted") return;
    hands = false;
    if (e.error !== "aborted") {
      toast("Voice unavailable. Check microphone permission or type instead.");
      ask();
    }
  };
  r.onend = () => {
    if (c?.docs) toolbar();
    rec = null;
    el("mic").innerHTML = icon("mic") + "Tap to talk";
    icons();
  };
  try {
    r.start();
    el("mic").textContent = "Listening… Tap to stop";
  } catch {
    hands = false;
    r.onend();
    ask();
  }
}
function answer(i) {
  reply(
    steps[c.step][i + 1] +
      " " +
      (gaps(c.room).length
        ? "Still needed in " + c.room + ": " + gaps(c.room).join(", ") + "."
        : ""),
  );
}
async function routeQuestion(raw) {
  let q = raw.trim().replace(/[?.!]$/, "");
  if (/^(next|continue|next step)$/i.test(q)) return go(1);
  if (/^(back|previous|previous step)$/i.test(q)) return go(-1);
  if (/^(take|capture|snap)( a)?( photo| picture)?$/i.test(q)) return capture();
  if (/^(show |view |open )?(the )?report$/i.test(q)) return report();
  let m = q.match(/^(?:add |save )?(?:a )?note\b[ :,]*(.*)/i);
  if (m) {
    if (!m[1]) return note();
    add(m[1]);
    return reply("Note saved in " + c.room + ". " + steps[c.step][1]);
  }
  if (
    /unsafe|danger|electric|hazard|sagging|collapse|safe\b|gas smell/i.test(q)
  )
    return reply(steps[0][1]);
  if (/^(?:add|record|new) (?:a )?(?:material |detail )?measurement$/i.test(q))
    return materialForm();
  if (
    /hover|floor area|ceiling height|square footage|room (?:size|dimensions?|measurements?)|measure (?:the |this )?room/i.test(
      q,
    )
  )
    return reply(hoverAnswer(q));
  if (/baseboard|door casing|trim measurements?/i.test(q) && !ai)
    return reply(steps[3][1]);
  if (contextual(q)) return;
  if (ai) {
    if (source === "empty")
      return reply("Start the camera or upload an image first.");
    reply("Reviewing the current frame…");
    let ticket = serial;
    try {
      const r = await fetch("/guide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          frame: currentFrame(),
          question: contextFor(q),
        }),
      });
      let data = await r.json();
      if (!data.answer) throw Error();
      if (serial === ticket) reply(data.answer);
      return;
    } catch {
      if (serial !== ticket) return;
      if (checking) {
        watching = false;
        toolbar();
      }
      return reply("AI unavailable. Built-in guidance: " + steps[c.step][1]);
    }
  }
  if (/measure|size|dimension|width/i.test(q)) return reply(steps[3][1]);
  if (/cause|cover|cost|policy|pay/i.test(q))
    return reply(
      "Record the reported event and timeline separately from observed damage. A qualified reviewer must assess cause, cost and coverage.",
    );
  if (/crack/i.test(q))
    return reply(
      "Record the location, direction, endpoints and any visible displacement. Photograph the full crack from a safe position. Leave structural assessment to a specialist.",
    );
  if (/water|leak|stain|wet|moisture/i.test(q))
    return reply(
      "Keep clear of wet electrical fittings and loose ceilings. Document the stain boundary and any peeling or swelling. Record when it was first noticed. A stain alone cannot establish the source.",
    );
  if (/see|looking|identify|analy/i.test(q))
    return reply(
      "The built-in guide can’t see the frame. Describe the damage or ask about measurements, cracks, staining or safety.",
    );
  if (/photo|capture|picture|document/i.test(q)) return answer(1);
  if (/repeat|what next|what should|what do/i.test(q)) return answer(0);
  reply(
    "I can guide this step or save an observation. Try “What should I capture?” or “Add note” followed by your observation.",
  );
}
init();
window.addEventListener("beforeprint", () => {
  const copy = document.createElement("div");
  copy.id = "printCopy";
  copy.innerHTML = modal.open
    ? modal.innerHTML
    : "Open View report to export this inspection.";
  document.body.append(copy);
});
window.addEventListener("afterprint", () => el("printCopy")?.remove());
