/* 프롬프트 통계 1.1.6 — full-page compatibility adapter for Marinara 2.5.4 */
const scheduleTimer = (fn, ms) =>
  typeof marinara?.setTimeout === "function" ? marinara.setTimeout(fn, ms) : setTimeout(fn, ms);
const cancelTimer = (id) => {
  if (id == null) return;
  if (typeof marinara?.clearTimeout === "function") marinara.clearTimeout(id);
  else clearTimeout(id);
};
const categories = [
  "프리셋",
  "사용자 지침",
  "캐릭터",
  "페르소나",
  "로어북",
  "기억",
  "최근 대화",
  "기타",
];
const english = [
  "Preset",
  "User instructions",
  "Character",
  "Persona",
  "Lorebook",
  "Memory",
  "Recent chat",
  "Other",
];
const palettes = [
  ["Bold", "#273155 #125393 #18979A #818B4F #F36F63 #E099AC #FBDA29 #B5BAB6"],
  ["Pink", "#A85F6A #EB6777 #F36F63 #EA82A7 #EE6D8B #F3A8C4 #F7A29D #F48E9A"],
  ["Earth", "#CB997E #DDBEA8 #FFE7D6 #B6B7A5 #A6A58C #6B705D #B1A7A5 #6C584A"],
  ["Rainbow", "#F74245 #F2732B #F7961E #FAC64E #8FBE6E #45A989 #277DA1 #55758E"],
  ["Blue", "#04045E #023E89 #0277B6 #0395C7 #06B4D8 #4BCAE3 #91E0EE #CAEFF7"],
  ["Soft Pastel", "#F5EBC8 #D5D5D7 #EBD8DC #F0EFEC #D4E4F1 #F0D9CC #C9D3C0 #DBD4DC"],
  ["Vintage Pastel", "#EDE992 #F6D0E1 #B0B0AB #BED390 #CDC2D3 #6D5B97 #F8B2A8 #3F3D55"],
].map(([name, colors]) => [name, colors.split(" ")]);
const ko = !document.documentElement.lang || document.documentElement.lang.startsWith("ko");
const tr = (a, b) => (ko ? a : b);
const names = ko ? categories : english;
function normalizedLabel(label) {
  return label
    .normalize("NFC")
    .toLowerCase()
    .replace(/[ _-]+/g, " ")
    .trim();
}
// Only declared group paths may supply nested section names.
function presetEntry(label, labels, parents = [], role) {
  if (!labels) return;
  const key = normalizedLabel(label);
  let index = labels;
  for (const parent of parents) {
    index = labels.scopes.get(normalizedLabel(parent));
    if (!index) return;
  }
  if (index.conflicts.has(key)) return { cat: 7 };
  const hit = index.sections.get(key);
  if (hit && (role !== "assistant" || hit.roles.has(role))) return hit;
}
function infer(label, labels, parents = [], role) {
  return presetEntry(label, labels, parents, role)?.cat ?? inferName(normalizedLabel(label));
}
function inferName(s) {
  if (/^(chat history|recent history|last message)$/.test(s)) return 6;
  if (
    /^(chat summary|chat summaries|older summaries|recent summaries|story summary|summary|summaries|past events|previous events|story so far|the story so far|recap|story recap|synopsis|current scene summary|scene summary|recalled scenes|recalled messages|recalled memories|memory recall|memory|memories|long term memory|요약|채팅 요약|요약된 채팅|대화 요약|지난 이야기|이전 이야기|지금까지의 이야기|지난 줄거리|이전 줄거리|줄거리 요약|기억|장기 기억)$/.test(
      s,
    )
  )
    return 5;
  if (
    /^(setting|lore|lorebook|world info before|world info after|world info|월드인포|월드 인포|로어북|세계관)$/.test(
      s,
    )
  )
    return 4;
  if (/^(dialogue examples|example dialogue|mes example)$/.test(s)) return 2;
  if (/^(persona|persona info|user persona|persona profile|페르소나|페르소나 프로필)$/.test(s)) return 3;
  if (
    /^(character|character info|character description|characters|character profile|other characters|others public faces|other public faces|public face|current wardrobe|wardrobe|캐릭터|캐릭터 프로필)$/.test(
      s,
    )
  )
    return 2;
  if (
    /^(?:author['’]?s? notes?|user instructions|custom instructions|작가\s*노트|사용자 지침)(?:$|[\s:：])/.test(
      s,
    )
  )
    return 1;
  return 7;
}
function engineXmlTag(name) {
  return name
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, "")
    .replace(/[\p{Variation_Selector}⃣]/gu, "")
    .replace(/^[\p{M}\s]+/u, "")
    .trim()
    .replace(/[\s-]+/g, "_")
    .replace(/_+/g, "_");
}
function engineHeading(name) {
  return name
    .replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, "")
    .replace(/[\p{Variation_Selector}⃣]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}
const markerCategories = new Map([
  ["character", 2],
  ["id_macro_cards", 2],
  ["dialogue_examples", 2],
  ["other_public_faces", 2],
  ["current_wardrobe", 2],
  ["persona", 3],
  ["lorebook", 4],
  ["world_info_before", 4],
  ["world_info_after", 4],
  ["chat_summary", 5],
  ["older_summaries", 5],
  ["current_scene_summary", 5],
  ["recalled_scenes", 5],
  ["recalled_messages", 5],
  ["memory_recall", 5],
  ["chat_history", 6],
  ["recent_history", 6],
]);
const truthy = (v) => v === true || v === "true" || v === 1 || v === "1";
const falsy = (v) => v === false || v === "false" || v === 0 || v === "0";
function labelIndex() {
  return { sections: new Map(), conflicts: new Set() };
}
function labelMap() {
  return { ...labelIndex(), scopes: new Map(), active: [] };
}
function putLabel(index, name, cat, roles, container = false, slot) {
  if (typeof name !== "string" || name.length > 512) return;
  for (const key of new Set([
    normalizedLabel(engineXmlTag(name)),
    normalizedLabel(engineHeading(name)),
  ])) {
    if (!key || index.conflicts.has(key)) continue;
    const old = index.sections.get(key);
    if (!old) index.sections.set(key, { cat, container, roles: new Set(roles), slot });
    else if (old.cat !== cat || old.container !== container) {
      index.sections.delete(key);
      index.conflicts.add(key);
    } else {
      if (old.slot !== slot) old.slot = undefined;
      for (const role of roles) old.roles.add(role);
    }
  }
}
const sectionRole = (s) => (["system", "user", "assistant"].includes(s.role) ? s.role : "system");
const headingLine = /^(#{1,6})\s+(.+?)(?:\s+#+)?$/;
// Memory Library replaces these macros when the server builds the prompt.
const memoryMacro = /\{\{\s*(?:기억|memory)\s*\}\}/i;
function presetVariables(full, choices) {
  const vars = new Map(Object.entries(record(full.preset?.variableValues)));
  const selected = { ...record(full.preset?.defaultChoices), ...record(choices) };
  for (const block of Array.isArray(full.choiceBlocks) ? full.choiceBlocks : []) {
    const key = block?.variableName;
    const options = parsed(block?.options);
    if (typeof key !== "string" || !Array.isArray(options)) continue;
    const values = new Set(options.map((o) => o?.value).filter((v) => typeof v === "string"));
    const raw = selected[key];
    const many = Array.isArray(raw) ? raw : [raw];
    const picked = [...new Set(many.filter((v) => values.has(v)))];
    const separator = typeof block.separator === "string" ? block.separator : ", ";
    if (raw === "" || !many.length) vars.set(key, "");
    else if (
      (truthy(block.randomPick) && picked.length > 1) ||
      picked.length * separator.length > 2097152
    )
      vars.delete(key);
    else if (truthy(block.multiSelect) && raw !== undefined) vars.set(key, picked.join(separator));
    else vars.set(key, picked[0] ?? options[0]?.value ?? "");
  }
  // Expand only literal preset values. Never execute or re-roll macros.
  let remaining = 2097152;
  return (text) =>
    typeof text !== "string" || !text.includes("{{")
      ? text
      : text.replace(/\{\{\s*([^{}\r\n]{1,128}?)\s*\}\}/g, (token, key) => {
          if (memoryMacro.test(token)) return token;
          const value = vars.get(key);
          if (typeof value !== "string" || value.length > remaining) return token;
          remaining -= value.length;
          return value;
        });
}
function templateCategory(content) {
  const macro =
    typeof content === "string" &&
    content.length <= 1024 &&
    content.trim().match(/^\{\{([^{}\n]+)\}\}$/);
  if (!macro) return 0;
  const name = macro[1].trim().toLowerCase();
  if (name === "기억" || name === "memory") return 5;
  if (name.startsWith("outlet::")) return 4;
  return markerCategories.get(name) ?? 0;
}
// An unwrapped section may provide several literal wrappers of its own.
function templateLabels(text, put) {
  if (typeof text !== "string" || !/[<#]/.test(text)) return;
  let depth = 0,
    level = 7,
    heading,
    outer,
    start;
  const finishHeading = (end) => {
    if (heading) put(heading.name, text.slice(heading.start, end));
  };
  for (const { line, index, end } of proseLines(text)) {
    const tag = line.match(/^<(\/?)([\p{L}\p{M}\p{N}_-]+)>$/u);
    if (tag) {
      if (tag[1]) {
        if (depth > 0 && --depth === 0 && outer === tag[2]) put(outer, text.slice(start, index));
      } else if (depth++ === 0) {
        outer = tag[2];
        start = end;
      }
    } else if (!depth) {
      const h = line.match(headingLine);
      if (h && h[1].length <= level) {
        level = h[1].length;
        finishHeading(index);
        heading = { name: h[2], start: end };
      }
    }
  }
  finishHeading(text.length);
}
function presetLabelMap(full, choices) {
  const map = labelMap();
  if (!Array.isArray(full?.sections)) return map;
  const order = parsed(full.preset?.sectionOrder);
  const ordered = Array.isArray(order) ? new Set(order) : null;
  const groups = new Map(),
    children = new Map(),
    off = new Set();
  for (const g of Array.isArray(full.groups) ? full.groups : []) {
    if (typeof g?.id !== "string") continue;
    groups.set(g.id, { name: g.name, index: labelIndex(), roles: new Set(), cats: new Set() });
    if (falsy(g.enabled)) off.add(g.id);
    if (!children.has(g.parentGroupId)) children.set(g.parentGroupId, []);
    children.get(g.parentGroupId).push(g.id);
  }
  for (const id of off) for (const child of children.get(id) ?? []) off.add(child);
  const expand = presetVariables(full, choices);
  const wrapped = full.preset?.wrapFormat !== "none";
  for (const s of full.sections) {
    if (!s || falsy(s.enabled) || off.has(s.groupId) || (ordered && !ordered.has(s.id))) continue;
    const group = groups.get(s.groupId),
      role = sectionRole(s);
    const marker = truthy(s.isMarker);
    const content = marker ? null : expand(s.content);
    const config = marker ? record(s.markerConfig) : null;
    const cat = marker
      ? config.type === "agent_data" && config.agentType === "memory_nag"
        ? 5
        : (markerCategories.get(config.type) ?? 7)
      : templateCategory(content);
    if (!marker && content) map.active.push({ id: s.id, name: s.name, content, cat });
    if (group) {
      group.cats.add(cat);
      group.roles.add(role);
    }
    const put = (name, body = content) => {
      const type = body === content ? cat : templateCategory(body);
      const slot = typeof body === "string" && memoryMacro.test(body) ? body : undefined;
      if (slot) map.hasMemorySlot = true;
      putLabel(map, name, type, [role], false, slot);
      if (group) putLabel(group.index, name, type, [role], false, slot);
    };
    if (wrapped && (marker || !truthy(s.skipWrap))) put(s.name);
    else if (!marker) {
      if (typeof content === "string" && memoryMacro.test(content)) {
        map.looseMemory ??= new Set();
        map.looseMemory.add(role);
      }
      templateLabels(content, put);
    }
  }
  if (wrapped)
    for (const g of groups.values()) {
      if (!g.cats.size || typeof g.name !== "string") continue;
      const cat = g.cats.size === 1 ? [...g.cats][0] : 7;
      putLabel(map, g.name, cat, g.roles, true);
      const key = normalizedLabel(engineXmlTag(g.name));
      if (key) map.scopes.set(key, map.scopes.has(key) ? null : g.index);
    }
  return map;
}
function addMemoryLabels(map, placements) {
  if (!Array.isArray(placements)) return map;
  for (const p of placements.slice(0, 32)) {
    const item = record(p);
    if (markerCategories.get(item.markerType) === 5)
      putLabel(map, item.sectionName, 5, [sectionRole(item)]);
  }
  return map;
}
function* proseLines(text) {
  let fence = null;
  for (const match of text.matchAll(/^.*(?:\r?\n|$)/gm)) {
    const line = match[0].trim(),
      marker = line.match(/^(`{3,}|~{3,})/);
    if (marker) {
      if (!fence) fence = marker[1];
      else if (marker[1][0] === fence[0] && marker[1].length >= fence.length) fence = null;
    } else if (!fence) yield { line, index: match.index, end: match.index + match[0].length };
  }
}
function hasContent(text) {
  return (
    text.replace(/^[ \t]*<\/?[\p{L}\p{N}_][\p{L}\p{M}\p{N}_-]*>[ \t]*\r?$/gmu, "").trim().length > 0
  );
}
const conversationSections = new Map([
  ["instructions", 0],
  ["important_memories", 5],
  ["summary", 5],
  ["memories", 5],
  ["connected_roleplay", 5],
  ["connected_game", 5],
  ["lore", 4],
  ["context", 7],
  ["commands", 7],
  ["output_format", 7],
  ["connected_roleplay_instructions", 7],
  ["connected_game_instructions", 7],
]);
const conversationProfileFields = new Set([
  "description",
  "personality",
  "backstory",
  "appearance",
  "scenario",
  "example_dialogue",
  "system_prompt",
  "rpg_attributes",
]);
function conversationCategory(label) {
  const name = normalizedLabel(label).replaceAll(" ", "_");
  if (/^summary(?:_\(|$)/.test(name)) return 5;
  if (conversationSections.has(name)) return conversationSections.get(name);
  const cat = infer(label);
  return cat >= 1 && cat <= 6 ? cat : 7;
}
// A ledger has its own delimiters. A hand-written note can be plain text.
function ledgerRange(text) {
  const start = text.indexOf("[Memory: what the characters remember");
  if (start < 0) return;
  const footer = text.indexOf("[End of memory.", start);
  if (footer < 0) return;
  const end = text.indexOf("]", footer);
  if (end >= 0) return [start, end + 1];
}
function memoryRange(body, template) {
  const fields = matchView(template.trim()).text.split(memoryMacro);
  if (fields.length === 2) {
    const [before, after] = fields;
    const view = matchView(body),
      { text } = view;
    let a = before.length,
      b = text.trimEnd().length - after.length;
    if (!text.startsWith(before) || !text.startsWith(after, b)) {
      // Other macros can change the surrounding instructions. A single
      // literal XML wrapper immediately around the slot still identifies it.
      const tag = before.trimEnd().match(/<([\p{L}\p{N}_-]+)>$/u)?.[1];
      if (!tag || !after.trimStart().startsWith("</" + tag + ">")) return ledgerRange(body);
      const open = "<" + tag + ">";
      a = text.indexOf(open);
      if (a < 0 || a !== text.lastIndexOf(open)) return ledgerRange(body);
      a += open.length;
      b = text.indexOf("</" + tag + ">", a);
    }
    if (b <= a) return;
    const value = text.slice(a, b);
    if (!value.trim() || memoryMacro.test(value)) return;
    a += value.length - value.trimStart().length;
    b -= value.length - value.trimEnd().length;
    return [sourceOffset(view, a), sourceOffset(view, b)];
  }
  return ledgerRange(body);
}
function partition(messages, chatMode, labels) {
  const conversation = chatMode === "conversation";
  if (conversation) labels = undefined;
  const spans = [],
    profiles = [];
  let profileBoundary = 0,
    instructionsSeen = false;
  let history = null;
  messages.forEach((m, mi) => {
    function add(start, end, label, cat, path = [label], basis) {
      if (end <= start) return;
      const text = m.content.slice(start, end);
      const visible = hasContent(text);
      spans.push({
        mi,
        start,
        end,
        label,
        role: m.role,
        text,
        cat,
        path,
        key: JSON.stringify(["path", m.role, path]),
        legacyKey: JSON.stringify([m.role, label]),
        visible,
        basis:
          !visible && basis === "preset"
            ? "structure"
            : (basis ?? (!visible ? "structure" : cat === 7 ? "unknown" : "tag")),
      });
    }
    function addMemory(start, end, range, label, cat, path) {
      const [a, b] = range;
      add(start, a, label, cat, path);
      add(a, b, names[5], 5, [...path, "{{기억}}"], "preset");
      add(b, end, label, cat, path);
    }
    function parse(start, end) {
      if (end <= start) return;
      const text = m.content.slice(start, end);
      if (!text.includes("<")) {
        if (conversation && m.role === "user") add(start, end, m.role, 6, [m.role], "conversation");
        else plain(start, end);
        return;
      }
      const root = { children: [] },
        stack = [root];
      // Keep XML inside a Markdown memory section with its owning heading.
      let memoryLevel = 0;
      for (const match of proseLines(text)) {
        const { line } = match;
        if (labels?.hasMemorySlot && stack.length === 1) {
          const heading = line.startsWith("#") && line.match(headingLine);
          if (heading && (!memoryLevel || heading[1].length <= memoryLevel))
            memoryLevel = presetEntry(heading[2], labels, [], m.role)?.slot ? heading[1].length : 0;
          if (memoryLevel) continue;
        }
        const tag = conversation
          ? line.match(
              /^<(\/?)([\p{L}\p{N}_][\p{L}\p{M}\p{N}_-]*|)(?:[ \t]+[\w:-]+=(?:"[^"\r\n]*"|'[^'\r\n]*'))*[ \t]*>$/u,
            )
          : line.match(/^<(\/?)([\p{L}\p{N}_][\p{L}\p{M}\p{N}_-]*)>$/u);
        if (!tag) continue;
        if (!tag[1]) {
          const node = {
            label: tag[2],
            start: start + match.index,
            children: [],
          };
          stack.at(-1).children.push(node);
          stack.push(node);
          if (stack.length > 128) {
            add(start, end, m.role, 7);
            return;
          }
        } else {
          const index = stack.findLastIndex((n) => n.label === tag[2]);
          if (index > 0) {
            stack[index].end = start + match.end;
            stack.length = index;
          }
        }
      }
      // Unpaired markers (e.g. <START>) remain text; paired descendants survive.
      function paired(nodes) {
        return nodes.flatMap((n) => (n.end === undefined ? paired(n.children) : [n]));
      }
      if (conversation) {
        const nodes = paired(root.children);
        const chatRole = m.role === "user";
        let suffix = end;
        if (m.role === "user") {
          for (let i = nodes.length - 1; i >= 0; i--) {
            const node = nodes[i];
            if (
              !conversationSections.has(node.label) ||
              node.label === "instructions" ||
              m.content.slice(node.end, suffix).trim()
            )
              break;
            suffix = node.start;
          }
        }
        let at = start;
        for (const node of nodes) {
          if (chatRole) add(at, node.start, m.role, 6, [m.role], "conversation");
          else plain(at, node.start);
          let cat = chatRole ? 6 : conversationCategory(node.label);
          if (m.role === "user" && node.start >= suffix) cat = conversationSections.get(node.label);
          if (!chatRole) {
            if (node.label === "instructions") instructionsSeen = true;
            if (node.label === "summary" || node.label === "lore") profileBoundary++;
          }
          const label = node.label || "profile";
          add(
            node.start,
            node.end,
            label,
            cat,
            [label],
            cat === 7 && !conversationSections.has(node.label) ? "unknown" : "conversation",
          );
          const fields = !chatRole && instructionsSeen && cat === 7 ? paired(node.children) : [];
          if (
            fields.length &&
            !conversationSections.has(node.label) &&
            fields.every((field) => conversationProfileFields.has(field.label))
          )
            profiles.push({
              span: spans.at(-1),
              boundary: profileBoundary,
            });
          at = node.end;
        }
        if (chatRole) add(at, end, m.role, 6, [m.role], "conversation");
        else plain(at, end);
        return;
      }
      function visit(node, parents = [], inherited = 7) {
        if (conversation) {
          const cat = conversationCategory(node.label);
          add(
            node.start,
            node.end,
            node.label,
            cat,
            [...parents, node.label],
            cat === 7 ? "unknown" : "conversation",
          );
          return;
        }
        const name = normalizedLabel(node.label);
        // Markdown has no closing group delimiter. An adjacent ungrouped
        // section can be parsed as a child of the preceding group heading.
        const hit =
          presetEntry(node.label, labels, parents, m.role) ??
          (node.level === 2 && parents.length === 1 && labels?.scopes.has(normalizedLabel(parents[0]))
            ? presetEntry(node.label, labels, [], m.role)
            : undefined);
        const cat = hit?.cat ?? inferName(name);
        const children = paired(node.children);
        const path = [...parents, node.label];
        const effective = cat === 7 ? inherited : cat;
        if (hit?.slot) {
          const from = m.content.indexOf("\n", node.start) + 1;
          const to = node.level ? node.end : m.content.lastIndexOf("</", node.end - 1);
          if (from > node.start && from < to) {
            const body = m.content.slice(from, to);
            if (cat === 5 && memoryMacro.test(body.trim()) && templateCategory(body) === 5)
              return add(node.start, node.end, node.label, 0, path, "preset");
            if (cat === 0) {
              const range = memoryRange(body, hit.slot);
              if (range)
                return addMemory(
                  node.start,
                  node.end,
                  [from + range[0], from + range[1]],
                  node.label,
                  0,
                  path,
                );
            }
          }
        }
        // A preset marker named "Lore" is one source, not a mixed lore group.
        if ((hit ? !hit.container : cat > 0 && cat !== 7 && name !== "lore") || !children.length) {
          add(
            node.start,
            node.end,
            node.label,
            effective,
            path,
            hit && effective !== 7 ? "preset" : undefined,
          );
          return;
        }
        let at = node.start;
        const shellCat = hit?.container && node.level ? 0 : effective;
        for (const child of children) {
          add(
            at,
            child.start,
            node.label,
            hasContent(m.content.slice(at, child.start)) ? shellCat : 7,
            path,
          );
          visit(child, path, hit?.container ? 7 : effective);
          at = child.end;
        }
        add(
          at,
          node.end,
          node.label,
          effective === 0 && hasContent(m.content.slice(at, node.end)) ? 0 : 7,
          path,
        );
      }
      function unheaded(a, b) {
        if (b <= a) return;
        if (labels?.looseMemory?.has(m.role)) {
          const range = ledgerRange(m.content.slice(a, b));
          if (range) {
            addMemory(a, b, [a + range[0], a + range[1]], m.role, 7, [m.role]);
            return;
          }
        }
        add(a, b, m.role, 7);
      }
      function plain(a, b) {
        if (b <= a) return;
        if (!m.content.slice(a, b).includes("#")) return unheaded(a, b);
        const root = { children: [] },
          stack = [root];
        for (const { line, index } of proseLines(m.content.slice(a, b))) {
          const heading = line.match(headingLine);
          if (!heading) continue;
          const level = heading[1].length,
            pos = a + index;
          while (stack.length > 1 && stack.at(-1).level >= level) stack.pop().end = pos;
          const node = {
            label: heading[2],
            level,
            start: pos,
            end: b,
            children: [],
          };
          stack.at(-1).children.push(node);
          stack.push(node);
        }
        let at = a;
        for (const node of root.children) {
          unheaded(at, node.start);
          visit(node);
          at = node.end;
        }
        unheaded(at, b);
      }
      let at = start;
      for (const node of paired(root.children)) {
        plain(at, node.start);
        visit(node);
        at = node.end;
      }
      plain(at, end);
    }
    if (conversation) {
      // Assistant messages cannot contain Engine's user-tail injections.
      if (m.role === "assistant") add(0, m.content.length, m.role, 6, [m.role], "conversation");
      else parse(0, m.content.length);
      return;
    }
    if (!history && !m.content.includes("<") && !m.content.includes("## ")) {
      parse(0, m.content.length);
      return;
    }
    let at = 0;
    const opaque = [];
    for (const match of proseLines(m.content)) {
      const { line } = match;
      if (!history) {
        const tag = line.match(/^<(\/?)([\p{L}\p{N}_][\p{L}\p{M}\p{N}_-]*)>$/u);
        if (tag) {
          if (tag[1]) {
            const index = opaque.lastIndexOf(tag[2]);
            if (index >= 0) {
              opaque.length = index;
              continue;
            }
          } else {
            if (opaque.length) {
              opaque.push(tag[2]);
              continue;
            }
            const entry = presetEntry(tag[2], labels, [], m.role);
            const cat = entry?.cat ?? inferName(normalizedLabel(tag[2]));
            if (
              (entry && !entry.container && cat !== 6) ||
              (!entry && cat >= 1 && cat <= 5 && normalizedLabel(tag[2]) !== "lore") ||
              (!entry && normalizedLabel(tag[2]) === "last message")
            )
              opaque.push(tag[2]);
          }
        }
        if (opaque.length) continue;
      }
      if (!line.startsWith("<") && !line.startsWith("## ")) continue;
      const mdOpen = line.match(/^## (Chat|Recent) History$/i);
      if (mdOpen && history?.kind !== "xml" && infer(line.slice(3), labels, [], m.role) === 6) {
        if (history) add(at, match.index, history.label, 6);
        else parse(at, match.index);
        at = match.index;
        history = {
          kind: "markdown",
          label: mdOpen[1].toLowerCase() === "recent" ? "recent_history" : "chat_history",
        };
      } else if (history) {
        const xmlClose = line.match(/^<\/(chat_history|recent_history)>$/i);
        if (history.kind === "xml" && xmlClose?.[1].toLowerCase() === history.label) {
          add(at, match.end, history.label, 6);
          at = match.end;
          history = null;
        } else if (/^(?:<last_message>|## Last Message)$/i.test(line)) {
          add(at, match.index, history.label, 6);
          at = match.index;
          history = null;
          if (/^<last_message>$/i.test(line)) opaque.push("last_message");
        } else if (
          history.kind === "markdown" &&
          line.startsWith("## ") &&
          !m.content.slice(at, match.index).trim()
        )
          history = null;
      } else {
        const xmlOpen = line.match(/^<(chat_history|recent_history)>$/i);
        if (!xmlOpen || infer(xmlOpen[1], labels, [], m.role) !== 6) continue;
        parse(at, match.index);
        at = match.index;
        history = { kind: "xml", label: xmlOpen[1].toLowerCase() };
      }
    }
    if (history) add(at, m.content.length, history.label, 6);
    else parse(at, m.content.length);
  });
  // Only infer a persona when exactly one profile follows the summary or lore.
  if (!profiles.length) return spans;
  const before = profiles.filter((p) => p.boundary === 0);
  const after = profiles.filter((p) => p.boundary > 0);
  if (before.length && after.length === 1) {
    for (const { span } of before) {
      span.cat = 2;
      span.basis = "conversation";
      span.key = JSON.stringify(["conversation", span.role, 2, span.path]);
    }
    const { span } = after[0];
    span.cat = 3;
    span.basis = "conversation";
    span.key = JSON.stringify(["conversation", span.role, 3, span.path]);
  }
  return spans;
}
function sliceSpan(span, start, end, source) {
  const text = span.text.slice(start - span.start, end - span.start);
  return { ...span, ...source, start, end, text, visible: hasContent(text) };
}
const partCategories = new Map([
  ["authorsNote", 1],
  ["characterDepth", 2],
  ["worldInfo", 4],
]);
function engineParts(message) {
  if (!Array.isArray(message.parts)) return [];
  const length = message.content.length;
  const parts = message.parts
    .slice(0, 256)
    .filter(
      (p) =>
        p &&
        partCategories.has(p.label) &&
        Number.isInteger(p.start) &&
        Number.isInteger(p.end) &&
        p.start >= 0 &&
        p.end > p.start &&
        p.end <= length,
    )
    .sort((a, b) => a.start - b.start || b.end - a.end);
  // Overlapping ranges cannot both be the source; keep the first.
  let end = 0;
  return parts.filter((p) => {
    if (p.start < end) return false;
    end = p.end;
    return true;
  });
}
// Ordered, non-overlapping ranges can cross more than one prompt section.
function applyRanges(spans, ranges, describe, keep) {
  if (!ranges.length) return spans;
  const output = [];
  let first = 0;
  for (const span of spans) {
    while (first < ranges.length) {
      const r = ranges[first];
      if (r.mi > span.mi || (r.mi === span.mi && r.end > span.start)) break;
      first++;
    }
    const next = ranges[first];
    if (!next || next.mi !== span.mi || next.start >= span.end || keep?.(span)) {
      output.push(span);
      continue;
    }
    let at = span.start;
    for (let i = first; i < ranges.length; i++) {
      const r = ranges[i];
      if (r.mi !== span.mi || r.start >= span.end) break;
      const start = Math.max(at, r.start),
        end = Math.min(span.end, r.end);
      if (end <= start) continue;
      if (start > at) output.push(sliceSpan(span, at, start));
      output.push(sliceSpan(span, start, end, describe(span, r)));
      at = end;
    }
    if (at < span.end) output.push(sliceSpan(span, at, span.end));
  }
  return output;
}
function applyParts(spans, messages) {
  const parts = [];
  messages.forEach((message, mi) => {
    if (message.parts?.length)
      for (const { start, end, label, depth } of engineParts(message))
        parts.push({ mi, start, end, label, depth });
  });
  return applyRanges(spans, parts, (span, part) => {
    const cat = partCategories.get(part.label);
    const label =
      part.label === "authorsNote"
        ? tr("작가 노트", "Author's note")
        : part.label === "characterDepth"
          ? tr("캐릭터 깊이 프롬프트", "Character depth prompt")
          : tr("월드인포", "World info");
    const depth = Number.isInteger(part.depth) ? part.depth : 0;
    return {
      cat,
      label,
      path: [tr("엔진 표시", "Engine label"), label, tr(`깊이 ${depth}`, `depth ${depth}`)],
      key: JSON.stringify(["engine", span.role, part.label]),
      legacyKey: "",
      basis: "engine",
    };
  });
}
function baseSpansFor(data, labels) {
  return applyParts(partition(data.messages, data.chatMode, labels), data.messages);
}
// Saving replaces the rules array. Its index can be shared across renders.
const ruleIndexes = new WeakMap();
function ruleCategory(span, rules, chat, preset = null) {
  if (!rules.length) return null;
  let index = ruleIndexes.get(rules);
  if (!index) {
    index = new Map();
    for (const r of rules) {
      if (!index.has(r.key)) index.set(r.key, []);
      index.get(r.key).push(r);
    }
    ruleIndexes.set(rules, index);
  }
  // Priority in descending order: local chat, matching preset, exact path.
  let best = -1,
    result = null;
  for (const key of [span.key, span.legacyKey]) {
    const entries = index.get(key);
    if (!entries) continue;
    for (const r of entries) {
      if (r.chat !== chat && r.chat !== "*") continue;
      if (r.preset && preset && r.preset !== preset) continue;
      const score =
        (r.chat === chat ? 4 : 0) +
        ((preset ? r.preset === preset : !r.preset) ? 2 : 0) +
        (key === span.key ? 1 : 0);
      const cat = r.cat === 8 ? 2 : r.cat;
      if (score > best) {
        best = score;
        result = cat;
      } else if (score === best && result !== cat) result = 7;
    }
  }
  return result;
}
function originalRange(text, start, end) {
  // Only CRLF consumes two source units for one textarea unit.
  let from = start,
    to = end;
  for (let at = text.indexOf("\r\n"); at !== -1 && at < to; at = text.indexOf("\r\n", at + 2)) {
    if (at < from) from++;
    to++;
  }
  return [from, to];
}
function splitSpan(span, start, end) {
  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 0 ||
    end > span.text.length ||
    start >= end
  )
    throw Error("range");
  const graphemes = new Intl.Segmenter(undefined, {
    granularity: "grapheme",
  }).segment(span.text);
  const boundary = (at) => at === span.text.length || graphemes.containing(at).index === at;
  if (!boundary(start) || !boundary(end)) throw Error("boundary");
  return [
    [0, start],
    [start, end],
    [end, span.text.length],
  ]
    .filter(([a, b]) => b > a)
    .map(([a, b]) => sliceSpan(span, span.start + a, span.start + b, { split: true }));
}
function parsed(value) {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}
function record(value) {
  value = parsed(value);
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}
function stringIds(value) {
  value = parsed(value);
  return Array.isArray(value)
    ? [...new Set(value.filter((id) => typeof id === "string" && id.length > 0 && id.length <= 512))]
    : [];
}
function referenceText(value, charName, userName) {
  if (typeof value !== "string") return "";
  const text = value
    .replace(/\{\{\/\/[\s\S]*?\}\}/g, "")
    .replace(
      /\{\{\s*(char|charName|user|userName)\s*\}\}/gi,
      (all, name) => (/^char/i.test(name) ? charName : userName) || all,
    )
    .replace(/\r\n?/g, "\n")
    .replace(/^[ \t]+/gm, "")
    .trim();
  return /\{\{|\}\}/.test(text) ? "" : text;
}
function referenceCandidates(bundle, active = presetLabelMap(bundle.preset).active) {
  const candidates = [],
    chat = record(bundle.chat),
    meta = record(chat.metadata);
  const cards = (bundle.characters ?? []).map((row) => ({
    row,
    data: record(row.data),
  }));
  const persona = record(bundle.persona);
  const primary = cards.find(({ row }) => row.id === bundle.characterId) ?? cards[0];
  const charName = primary?.data.name ?? "",
    userName = persona.name ?? "";
  const add = (text, cat, id, label, character = charName, role) => {
    text = referenceText(text, character, userName);
    if (!text) return;
    candidates.push({ text, cat, id, label, role });
    const collapsed = text.replace(/\n{3,}/g, "\n\n");
    if (collapsed !== text) candidates.push({ text: collapsed, cat, id, label, role });
  };
  const profileFields = (data, ext) => [
    data.description,
    data.personality,
    data.backstory ?? ext.backstory,
    data.appearance ?? ext.appearance,
    data.scenario,
  ];
  const profile = (data, cat, id) => {
    const label = typeof data.name === "string" ? data.name : names[cat];
    const ext = record(data.extensions);
    const fields = profileFields(data, ext);
    const resolved = fields
      .map((v) => referenceText(v, cat === 2 ? data.name : charName, userName))
      .filter(Boolean);
    add(resolved.join("\n"), cat, id, label);
    for (const value of [
      ...fields,
      data.publicFace ?? ext.publicFace,
      data.mes_example,
      data.system_prompt,
      data.post_history_instructions,
    ])
      add(value, cat, id, label, cat === 2 ? data.name : charName);
    const wardrobe = record(data.wardrobe ?? ext.wardrobe);
    for (const item of Array.isArray(wardrobe.items) ? wardrobe.items.slice(0, 200) : []) {
      const entry = record(item);
      if (typeof entry.description === "string" && entry.description.trim()) {
        add(
          entry.description,
          cat,
          `${id}:wardrobe:${typeof entry.id === "string" ? entry.id : ""}`,
          label,
          cat === 2 ? data.name : charName,
        );
      }
    }
  };
  for (const { row, data } of cards) profile(data, 2, `character:${row.id}`);
  if (bundle.persona) profile(persona, 3, `persona:${bundle.persona.id}`);
  for (const entry of bundle.entries ?? [])
    add(entry.content, 4, `lorebook:${entry.id}`, entry.comment || entry.name || names[4]);
  add(meta.authorNotes, 1, "author-notes", tr("작가 노트", "Author notes"));
  const summaryLabel = tr("채팅 요약", "Chat summary");
  add(meta.summary, 5, "chat-summary", summaryLabel);
  for (const entry of Array.isArray(meta.summaryEntries) ? meta.summaryEntries.slice(0, 500) : []) {
    const item = record(entry);
    if (item.enabled === false || typeof item.id !== "string") continue;
    const itemLabel =
      typeof item.title === "string" && item.title.trim() ? item.title.trim() : summaryLabel;
    add(item.content, 5, `chat-summary:${item.id}`, itemLabel);
    for (const [ni, note] of (Array.isArray(item.privateNotes)
      ? item.privateNotes.slice(0, 100)
      : []
    ).entries()) {
      const n = record(note);
      if (typeof n.text === "string" && n.text.trim())
        add(n.text, 5, `chat-summary:${item.id}:note:${ni}`, itemLabel);
    }
  }
  for (const message of bundle.messages ?? []) {
    if (!["user", "assistant"].includes(message.role)) continue;
    const owner = cards.find(({ row }) => row.id === message.characterId);
    add(
      message.content,
      6,
      `message:${message.id}`,
      tr("대화 원본", "Chat message"),
      owner?.data.name ?? charName,
      message.role,
    );
  }
  for (const section of active) {
    add(section.content, section.cat, `section:${section.id}`, section.name || names[0]);
  }
  return candidates;
}
// Record only points where indentation or CRLF removal changes the offset.
function matchView(content) {
  if (!/\r|^[ \t]/m.test(content)) return { text: content };
  const points = [],
    shifts = [];
  let removed = 0;
  const text = content.replace(/^[ \t]+|\r\n?[ \t]*|\n[ \t]+/g, (chunk, start) => {
    const replacement = start === 0 && (chunk[0] === " " || chunk[0] === "\t") ? "" : "\n";
    const drop = chunk.length - replacement.length;
    if (drop) {
      points.push(start - removed + replacement.length);
      removed += drop;
      shifts.push(removed);
    }
    return replacement;
  });
  return { text, points, shifts };
}
function sourceOffset(view, index) {
  if (!view.points) return index;
  let lo = 0,
    hi = view.points.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (view.points[mid] <= index) lo = mid + 1;
    else hi = mid;
  }
  return lo ? index + view.shifts[lo - 1] : index;
}
function matchReferences(messages, candidates) {
  if (!candidates.length) return [];
  const views = messages.map((m) => {
    const view = matchView(m.content);
    view.trimmed = view.text.trim();
    view.first = view.text.search(/\S/);
    return view;
  });
  // Index only lines that could start a complete source match.
  const firstLine = (text) => text.split("\n", 1)[0].trim();
  const places = new Map();
  for (const c of candidates) {
    const key = firstLine(c.text);
    if (!places.has(key)) places.set(key, []);
  }
  views.forEach(({ text }, mi) => {
    for (let at = 0; at <= text.length;) {
      let end = text.indexOf("\n", at);
      if (end < 0) end = text.length;
      const line = text.slice(at, end);
      const start = line.trimStart();
      if (start) places.get(start.trimEnd())?.push({ mi, at: at + line.length - start.length });
      at = end + 1;
    }
  });
  const found = [];
  for (const candidate of candidates) {
    if (!candidate.text || candidate.text.length > 2 * 1024 * 1024) continue;
    const hits = [];
    for (const { mi, at } of places.get(firstLine(candidate.text))) {
      if (candidate.role && candidate.role !== messages[mi].role) continue;
      const { text, trimmed, first } = views[mi];
      if (!text.startsWith(candidate.text, at)) continue;
      const end = at + candidate.text.length;
      const nextLine = text.indexOf("\n", end);
      if (text.slice(end, nextLine < 0 ? text.length : nextLine).trim()) continue;
      if (
        candidate.text.length < 4 &&
        (candidate.cat !== 6 || (trimmed !== candidate.text && at !== first))
      )
        continue;
      hits.push({
        ...candidate,
        mi,
        start: sourceOffset(views[mi], at),
        end: sourceOffset(views[mi], end),
      });
      if (hits.length > (candidate.cat === 6 ? 128 : 1)) break;
    }
    if (
      hits.length === 1 ||
      (candidate.cat === 6 &&
        hits.length <= 128 &&
        hits.every(
          (hit) =>
            hit.start === messages[hit.mi].content.search(/\S/) ||
            views[hit.mi].trimmed === candidate.text,
        ))
    )
      found.push(...hits);
  }
  const matches = [];
  found.sort((a, b) => a.mi - b.mi || a.start - b.start || b.end - a.end);
  // Merge overlapping matches in one pass. Mixed sources are ambiguous.
  let first, end, mixed;
  for (const hit of found) {
    if (!first || hit.mi !== first.mi || hit.start >= end) {
      if (first && !mixed) matches.push({ ...first, end });
      first = hit;
      end = hit.end;
      mixed = false;
    } else {
      end = Math.max(end, hit.end);
      if (hit.cat !== first.cat) mixed = true;
    }
  }
  if (first && !mixed) matches.push({ ...first, end });
  return matches;
}
function applyReferences(spans, matches, rules, chat, preset = null) {
  return applyRanges(
    spans,
    matches,
    (span, match) => ({
      cat: match.cat,
      label: match.label,
      path: [tr("원본 대조", "Source match"), names[match.cat], match.label],
      key: JSON.stringify(["source", span.role, match.cat, match.id]),
      legacyKey: "",
      basis: "reference",
    }),
    (span) => (span.cat >= 1 && span.cat <= 6) || ruleCategory(span, rules, chat, preset) !== null,
  );
}
async function loadReferences(chatId, data, request, signal, onPreset) {
  const budget = { remaining: 24 * 1024 * 1024 },
    bundle = {
      characters: [],
      entries: [],
      messages: [],
      characterId: data.characterId,
    };
  let partial = false;
  const read = async (path) => {
    if (signal.aborted || budget.remaining <= 0) {
      partial = true;
      return null;
    }
    try {
      const response = await marinara.fetch(path, {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        redirect: "error",
        signal,
      });
      if (!response.ok) throw Error("reference");
      return await boundedJSON(response, budget);
    } catch {
      partial = true;
      return null;
    }
  };
  // Share identical reads only within this snapshot. Reopening always reads fresh data.
  const reads = new Map(),
    waiting = [];
  let running = 0;
  const get = (path) => {
    if (!reads.has(path)) {
      const ready = new Promise((resolve) => {
        const start = () => {
          running++;
          resolve();
        };
        if (running < 4) start();
        else waiting.push(start);
      });
      reads.set(
        path,
        ready
          .then(() => read(path))
          .finally(() => {
            running--;
            waiting.shift()?.();
          }),
      );
    }
    return reads.get(path);
  };
  const idPath = encodeURIComponent(chatId);
  bundle.chat = await get(`/api/chats/${idPath}`);
  if (!bundle.chat || bundle.chat.id !== chatId || bundle.chat.mode !== "roleplay")
    return { candidates: [], partial: true };
  const meta = record(bundle.chat.metadata);
  const characterIds = stringIds(bundle.chat.characterIds);
  if (
    typeof data.characterId === "string" &&
    data.characterId.length <= 512 &&
    !characterIds.includes(data.characterId)
  )
    characterIds.push(data.characterId);
  if (characterIds.length > 12) partial = true;
  const ids = characterIds.slice(0, 12);
  const personaCharacter = bundle.chat.personaCharacterId;
  const personaId = bundle.chat.personaId;
  const validId = (id) =>
    typeof id === "string" && id && id.length <= 512 && id !== "." && id !== ".." ? id : null;
  const chatPreset = validId(bundle.chat.promptPresetId) || validId(meta.presetId);
  let presetId = chatPreset,
    labels;
  const ready = (async () => {
    const connectionId = validId(bundle.chat.connectionId);
    let override;
    if (
      connectionId &&
      (data.source === "cached" || data.advancedMemory) &&
      !(meta.modelOverride?.connectionId === connectionId && meta.modelOverride?.model)
    ) {
      const model = await get("/api/connections/" + encodeURIComponent(connectionId));
      if (model?.id === connectionId) override = validId(model.promptPresetId);
    }
    for (const id of new Set([override, chatPreset])) {
      if (!id || signal.aborted) continue;
      const full = await get("/api/prompts/" + encodeURIComponent(id) + "/full");
      if (full?.preset?.id === id && Array.isArray(full.sections)) {
        presetId = id;
        bundle.preset = full;
        break;
      }
      partial = true;
    }
    labels = presetLabelMap(bundle.preset, presetId === chatPreset ? meta.presetChoices : null);
    return onPreset ? onPreset(labels) : true;
  })();
  // Plain prompts need source text anyway. For structured prompts wait for
  // the preset first so that a complete match costs no additional requests.
  const bare = data.messages?.length && data.messages.every((m) => !/[<#]/.test(m.content));
  if (onPreset && !bare && !(await ready))
    return { candidates: [], partial, preset: bundle.preset, presetId, presetOnly: true };
  await Promise.all([
    ready,
    (async () => {
      const persona =
        typeof personaCharacter === "string" && personaCharacter
          ? await get("/api/characters/" + encodeURIComponent(personaCharacter))
          : typeof personaId === "string" && personaId
            ? await get("/api/characters/personas/" + encodeURIComponent(personaId))
            : null;
      if (persona && persona.id === (personaCharacter || personaId))
        bundle.persona = personaCharacter ? { ...record(persona.data), id: persona.id } : persona;
    })(),
    (async () => {
      const linkedBooks = stringIds(meta.activeLorebookIds);
      const query = new URLSearchParams({
        limit: "32",
        offset: "0",
        active: "true",
        chatId,
        activeLorebookIds: linkedBooks.join(","),
        characterIds: [...ids, ...(personaCharacter ? [personaCharacter] : [])].join(","),
        personaId: personaCharacter ? "" : personaId || "",
      });
      const books = await get(`/api/lorebooks?${query}`);
      if (!books || !Array.isArray(books.items) || books.hasMore) partial = true;
      const bookIds = [
        ...new Set([...linkedBooks, ...stringIds((books?.items ?? []).map((book) => book.id))]),
      ];
      if (bookIds.length > 32) partial = true;
      for (let offset = 0; offset < Math.min(bookIds.length, 32) && !signal.aborted; offset += 4) {
        const pages = await Promise.all(
          bookIds
            .slice(offset, Math.min(offset + 4, 32))
            .map((id) => get(`/api/lorebooks/${encodeURIComponent(id)}/entries`)),
        );
        for (const entries of pages) {
          if (!Array.isArray(entries)) {
            partial = true;
            continue;
          }
          bundle.entries.push(
            ...entries.filter((e) => e && typeof e.id === "string" && typeof e.content === "string"),
          );
        }
        if (bundle.entries.length > 2000) {
          bundle.entries.length = 2000;
          partial = true;
          break;
        }
      }
    })(),
    (async () => {
      let before = "";
      const messages = [];
      for (let page = 0; page < 4 && !signal.aborted; page++) {
        const query = new URLSearchParams({ limit: "250" });
        if (before) query.set("before", before);
        const rows = await get(`/api/chats/${idPath}/messages?${query}`);
        if (
          !Array.isArray(rows) ||
          !rows.every(
            (m) =>
              m &&
              typeof m.id === "string" &&
              typeof m.content === "string" &&
              typeof m.role === "string",
          )
        ) {
          partial = true;
          break;
        }
        messages.unshift(...rows);
        const anchor = request.messageId ? messages.findIndex((m) => m.id === request.messageId) : -1;
        if (rows.length < 250 || !request.messageId || anchor >= 250) {
          if (rows.length === 250) partial = true;
          break;
        }
        if (page === 3) partial = true;
        const first = rows[0];
        if (typeof first.createdAt !== "string") {
          partial = true;
          break;
        }
        const cursor = `${first.createdAt}|${encodeURIComponent(first.id)}`;
        if (cursor === before) {
          partial = true;
          break;
        }
        before = cursor;
      }
      if (request.messageId) {
        const index = messages.findIndex((m) => m.id === request.messageId);
        if (index < 0) partial = true;
        else bundle.messages = messages.slice(0, index);
      } else if (data.source === "cached") {
        // The active answer is not input to its own request.
        const index = messages.findLastIndex((m) => m.role === "assistant");
        if (index >= 0) bundle.messages = messages.slice(0, index);
        else partial = true;
      } else bundle.messages = messages;
    })(),
    (async () => {
      const rows = await Promise.all(ids.map((id) => get(`/api/characters/${encodeURIComponent(id)}`)));
      bundle.characters = rows.filter((row, i) => row && row.id === ids[i]);
    })(),
  ]);
  if (signal.aborted) partial = true;
  return {
    candidates: referenceCandidates(bundle, labels.active),
    partial,
    preset: bundle.preset ?? null,
    presetId: typeof presetId === "string" && presetId.length <= 512 ? presetId : null,
  };
}

function allocate(weights, total) {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (!sum) return weights.map(() => 0);
  const raw = weights.map((w) => (w / sum) * total),
    a = raw.map(Math.floor);
  const order = raw.map((x, i) => ({ i, r: x - a[i] })).sort((x, y) => y.r - x.r || x.i - y.i);
  for (let n = total - a.reduce((x, y) => x + y, 0), i = 0; i < n; i++) a[order[i % order.length].i]++;
  return a;
}
const weight = (text) => {
  let n = 0;
  for (const ch of text) {
    const c = ch.codePointAt(0);
    n +=
      (c >= 0x1100 && c <= 0x11ff) ||
      (c >= 0x3130 && c <= 0x318f) ||
      (c >= 0xa960 && c <= 0xa97f) ||
      (c >= 0xac00 && c <= 0xd7af) ||
      (c >= 0xd7b0 && c <= 0xd7ff)
        ? 50
        : (c >= 0x3400 && c <= 0x4dbf) ||
            (c >= 0x4e00 && c <= 0x9fff) ||
            (c >= 0xf900 && c <= 0xfaff) ||
            (c >= 0x20000 && c <= 0x323af) ||
            (c >= 0x3040 && c <= 0x309f) ||
            (c >= 0x30a0 && c <= 0x30ff) ||
            (c >= 0x31f0 && c <= 0x31ff) ||
            (c >= 0xff66 && c <= 0xff9f) ||
            (c >= 0x1b000 && c <= 0x1b16f)
          ? 67
          : 25;
  }
  return n;
};
let alive = true,
  pending = null,
  referenceController = null,
  waitTimer,
  sequence = 0,
  active = null,
  rules = [],
  saving = false,
  settingsReady = false;
const settings = marinara.storage.get().catch(() => ({}));
let palette = palettes[0];
let storageWrites = Promise.resolve();
function patchStorage(value) {
  // The host reads and merges each patch. Keep palette and rule writes in order.
  const write = storageWrites.then(() => marinara.storage.patch(value));
  storageWrites = write.catch(() => {});
  return write;
}
const originalFetch = window.fetch;
const existing = new WeakSet(document.querySelectorAll('[role="dialog"]'));
function element(tag, text, cls) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}
function button(label, fn) {
  const b = element("button", label);
  b.type = "button";
  b.addEventListener("click", fn);
  return b;
}
function statusLine() {
  const line = element("p");
  line.setAttribute("role", "status");
  return line;
}
function selectBox(labels, label, value = 0) {
  const select = element("select");
  labels.forEach((name, index) => {
    const option = element("option", name);
    option.value = index;
    select.append(option);
  });
  select.value = value;
  select.setAttribute("aria-label", label);
  return select;
}
function palettePicker(root, weights) {
  const picker = element("details", undefined, "ps-palette");
  const toggle = element("summary", undefined, "ps-palette-toggle");
  const bar = element("span", undefined, "ps-bar");
  bar.setAttribute("aria-hidden", "true");
  for (const [index, weight] of weights.entries()) {
    const part = element("span");
    part.style.flexGrow = weight;
    part.style.backgroundColor = `var(--ps-${index})`;
    bar.append(part);
  }
  toggle.append(bar);
  const choices = element("div", undefined, "ps-palette-choices");
  const feedback = statusLine();

  function applyPalette() {
    const [name, colors] = palette;
    toggle.setAttribute("aria-label", `${tr("그래프 팔레트 변경", "Change chart palette")} · ${name}`);
    colors.forEach((color, index) => root.style.setProperty(`--ps-${index}`, color));
    for (const choice of choices.children) {
      choice.setAttribute("aria-pressed", String(choice.dataset.palette === name));
    }
  }
  for (const entry of palettes) {
    const [name, colors] = entry;
    const choice = button(name, async () => {
      palette = entry;
      applyPalette();
      picker.open = false;
      toggle.focus();
      feedback.remove();
      try {
        await patchStorage({ promptStatsPalette: name });
      } catch {
        if (palette === entry) {
          feedback.textContent = tr("팔레트를 저장하지 못했습니다.", "Could not save the palette.");
          picker.after(feedback);
        }
      }
    });
    choice.className = "ps-palette-option";
    choice.dataset.palette = name;
    choice.setAttribute("aria-label", name);
    const swatches = element("span", undefined, "ps-palette-swatches");
    swatches.setAttribute("aria-hidden", "true");
    for (const color of colors) {
      const swatch = element("span");
      swatch.style.backgroundColor = color;
      swatches.append(swatch);
    }
    choice.append(swatches);
    choices.append(choice);
  }
  picker.append(toggle, choices);
  applyPalette();
  return picker;
}
function iconButton(label, path, fn) {
  const control = button(undefined, fn);
  control.className = "ps-icon-button";
  control.title = label;
  control.setAttribute("aria-label", label);

  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  const shape = document.createElementNS(ns, "path");
  shape.setAttribute("d", path);
  svg.append(shape);
  control.append(svg);
  return control;
}
function restore() {
  if (!active) return;
  const { root, dialog, keys, snapshot } = active;
  active.cancelSearch();
  active = null;
  root.remove();
  dialog.removeEventListener("keydown", keys, true);
  if (snapshot.loading) {
    sequence++;
    referenceController?.abort();
  }
}
function mount(dialog, snapshot) {
  if (active || dialog.children.length < 2) return;
  const root = element("section");
  root.dataset.promptStatsRoot = "";
  const presetId = () => snapshot.preset?.id ?? null;
  const currentSpans = () =>
    applyReferences(
      snapshot.baseSpans,
      snapshot.references?.matches ?? [],
      rules,
      snapshot.chat,
      presetId(),
    );
  let spans = snapshot.loading ? snapshot.baseSpans : currentSpans();
  // Span objects are immutable; split/undo naturally use their own cache entries.
  const spanWeights = new WeakMap();
  const fallbackSpanWeights = new WeakMap();
  let estimatedTotal;
  const overrides = new Map();
  let tab = "stats",
    typing;
  const undo = [];
  let editor = null,
    fillRows = [];
  const selected = new Set();
  const toolbar = element("nav", undefined, "ps-tabs"),
    body = element("div", undefined, "ps-body"),
    status = statusLine();
  toolbar.setAttribute("aria-label", tr("프롬프트 보기", "Prompt views"));
  const tabs = [
    ["stats", tr("통계", "Statistics")],
    ["raw", tr("원문", "Original")],
    ["rules", tr("설정", "Settings")],
    ["native", tr("기본", "Default")],
  ].map(([view, label]) => {
    const control = button(label, () => {
      tab = view;
      render();
    });
    toolbar.append(control);
    return [view, control];
  });
  root.append(toolbar, body);
  const keys = (e) => {
    if (tab === "native") return;
    // Same shortcut test as the Engine: a Korean layout reports another key.
    if (
      (e.ctrlKey || e.metaKey) &&
      !e.altKey &&
      (e.key.toLowerCase() === "f" || (e.code === "KeyF" && !/^[a-z]$/i.test(e.key)))
    ) {
      e.preventDefault();
      e.stopPropagation();
      tab = "raw";
      render();
      body.querySelector("input")?.focus();
    }
  };
  function cancelSearch() {
    cancelTimer(typing);
    typing = undefined;
  }
  active = {
    root,
    dialog,
    keys,
    snapshot,
    cancelSearch,
    finishReferences() {
      spans = currentSpans();
      // Source loading has no editable statistics. Preserve searches and the native tab.
      if (tab === "stats") render();
    },
  };
  dialog.addEventListener("keydown", keys, true);
  function category(s, i) {
    if (overrides.has(i)) return overrides.get(i);
    return ruleCategory(s, rules, snapshot.chat, presetId()) ?? s.cat;
  }
  function remember() {
    undo.push({ spans: spans.slice(), overrides: new Map(overrides) });
    if (undo.length > 50) undo.shift();
  }
  function focusItem(i) {
    fillRows[category(spans[i], i)]?.();
    const row = body.querySelector(`[data-span-index="${i}"]`);
    if (!row) return;
    row.parentElement.open = true;
    row.open = true;
    row.firstElementChild.focus();
  }
  async function saveRules(next, feedback = status) {
    if (saving) return false;
    saving = true;
    try {
      const fresh = await marinara.storage.get();
      if (JSON.stringify(fresh.promptStatsRules ?? []) !== JSON.stringify(rules)) {
        feedback.textContent = tr(
          "다른 창에서 규칙이 변경되었습니다. 창을 다시 여세요.",
          "Rules changed in another tab. Reopen this viewer.",
        );
        return false;
      }
      await patchStorage({ promptStatsRules: next });
      rules = next;
      return true;
    } catch {
      feedback.textContent = tr("저장 실패. 다시 시도하세요.", "Save failed. Please retry.");
      return false;
    } finally {
      saving = false;
    }
  }
  function closeEditor() {
    if (!editor) return;
    editor.trigger.setAttribute("aria-expanded", "false");
    editor.box.remove();
    editor = null;
  }
  function showEditor(box, anchor, trigger) {
    anchor.after(box);
    editor = { box, trigger };
    trigger.setAttribute("aria-expanded", "true");
  }
  function cancelButton(trigger) {
    return button(tr("취소", "Cancel"), () => {
      closeEditor();
      trigger.focus();
    });
  }
  function edit(s, i, anchor, trigger) {
    closeEditor();
    const box = element("div", undefined, "ps-editor");
    const feedback = statusLine();
    const select = selectBox(names, tr("분류", "Category"), i === -1 ? 0 : category(s, i));
    const scope = selectBox(
      [
        tr("이번 스냅샷", "This snapshot"),
        tr("이 채팅의 같은 경로·이름", "Same path and name in this chat"),
        tr("전체 채팅의 같은 경로·이름", "Same path and name in all chats"),
      ],
      tr("적용 범위", "Scope"),
    );
    const targets = i === -1 ? [...selected] : [i];
    if (targets.some((j) => spans[j].split)) {
      scope.disabled = true;
      feedback.textContent = tr(
        "나눈 구간은 이번 창에서만 변경됩니다.",
        "Split ranges apply only in this viewer.",
      );
    }
    const actions = element("span", undefined, "ps-editor-actions");
    actions.append(
      button(tr("적용", "Apply"), async () => {
        const cat = Number(select.value);
        const targets = i === -1 ? [...selected] : [i];
        if (scope.value === "0" || targets.some((j) => spans[j].split)) {
          remember();
          targets.forEach((j) => overrides.set(j, cat));
        } else {
          const chat = scope.value === "1" ? snapshot.chat : "*";
          const keys = new Set(targets.map((j) => spans[j].key));
          const preset = snapshot.preset;
          const owner = preset ? { preset: preset.id, presetName: preset.name } : {};
          if (
            !(await saveRules(
              [
                ...rules.filter(
                  (r) =>
                    !(keys.has(r.key) && r.chat === chat && (r.preset ?? null) === (preset?.id ?? null)),
                ),
                ...[...keys].map((key) => ({ key, chat, cat, ...owner })),
              ],
              feedback,
            ))
          )
            return;
        }
        selected.clear();
        render();
        focusItem(targets[0]);
      }),
      cancelButton(trigger),
    );
    box.append(select, scope, actions, feedback);
    showEditor(box, anchor, trigger);
    select.focus();
  }
  function splitEditor(s, i, anchor, trigger) {
    closeEditor();
    const box = element("div", undefined, "ps-editor ps-split-editor");
    const help = element(
      "p",
      tr(
        "나눌 내용을 선택하고 분류를 고르세요. 원문은 바뀌지 않으며, 창을 닫으면 분할이 사라집니다.",
        "Select a passage and choose its category. Original text stays unchanged. Splits are cleared when this viewer closes.",
      ),
    );
    const input = element("textarea");
    input.readOnly = true;
    input.spellcheck = false;
    input.rows = 8;
    input.value = s.text;
    input.setAttribute("aria-label", tr("나눌 원문 범위 선택", "Select a passage to split"));
    const preview = element("p", undefined, "ps-selection");
    preview.setAttribute("role", "status");
    const select = selectBox(names, tr("선택 구간 분류", "Passage category"), category(s, i));
    const feedback = statusLine();
    const apply = button(tr("선택 구간 적용", "Apply to passage"), () => {
      const [start, end] = originalRange(s.text, input.selectionStart, input.selectionEnd);
      let parts;
      try {
        parts = splitSpan(s, start, end);
      } catch {
        feedback.textContent = tr(
          "완전한 글자를 포함하도록 범위를 다시 선택하세요.",
          "Select a range containing complete characters.",
        );
        input.focus();
        return;
      }
      remember();
      const previous = new Map(overrides);
      overrides.clear();
      previous.forEach((cat, j) => {
        if (j < i) overrides.set(j, cat);
        else if (j > i) overrides.set(j + parts.length - 1, cat);
      });
      const chosen = start === 0 ? 0 : 1;
      parts.forEach((_, offset) => {
        if (previous.has(i)) overrides.set(i + offset, previous.get(i));
      });
      overrides.set(i + chosen, Number(select.value));
      spans = [...spans.slice(0, i), ...parts, ...spans.slice(i + 1)];
      selected.clear();
      render();
      status.textContent = tr(
        "선택 구간을 분류했습니다. 아래에서 마지막 임시 변경을 취소할 수 있습니다.",
        "Passage classified. Use Undo last temporary change below to restore it.",
      );
      focusItem(i + chosen);
    });
    apply.disabled = true;
    let selectionKey = null;
    const updateSelection = () => {
      const nextKey = `${input.selectionStart}:${input.selectionEnd}`;
      if (nextKey === selectionKey) return;
      feedback.textContent = "";
      selectionKey = nextKey;
      const text = input.value.slice(input.selectionStart, input.selectionEnd);
      apply.disabled = !text.length;
      const previewChars = [];
      for (const char of text) {
        previewChars.push(char);
        if (previewChars.length > 100) break;
      }
      preview.textContent = text.length
        ? tr("선택: ", "Selected: ") +
          previewChars.slice(0, 100).join("") +
          (previewChars.length > 100 ? "…" : "")
        : tr(
            "텍스트를 드래그하거나 Shift + 방향키로 선택하세요.",
            "Select text by dragging or using Shift + arrow keys.",
          );
    };
    input.addEventListener("select", updateSelection);
    input.addEventListener("keyup", updateSelection);
    input.addEventListener("mouseup", updateSelection);
    const actions = element("span", undefined, "ps-editor-actions");
    actions.append(apply, cancelButton(trigger));
    box.append(help, input, preview, select, actions, feedback);
    showEditor(box, anchor, trigger);
    input.focus();
    input.setSelectionRange(0, 0);
    updateSelection();
  }
  function render() {
    cancelSearch();
    fillRows = [];
    closeEditor();
    body.replaceChildren();
    status.textContent = "";
    const native = tab === "native";
    root.dataset.mode = tab;
    body.hidden = native;
    status.hidden = native;
    for (const [view, control] of tabs) {
      control.setAttribute("aria-pressed", String(view === tab));
    }
    if (native) return;
    if (tab === "rules") {
      rules.forEach((r, i) => {
        const row = element("div", undefined, "ps-row");
        row.append(
          element(
            "span",
            `${r.key} → ${names[r.cat === 8 ? 2 : r.cat]} (${r.chat === "*" ? tr("전체", "Global") : tr("채팅", "Chat")}${r.preset ? ` · ${tr("프리셋", "Preset")} ${r.presetName || r.preset.slice(0, 8)}` : ""})`,
          ),
          button(tr("삭제", "Delete"), async () => {
            row.append(status);
            if (await saveRules(rules.filter((_, j) => j !== i))) render();
          }),
        );
        body.append(row);
      });
      if (!rules.length) body.append(element("p", tr("저장한 규칙이 없습니다.", "No saved rules.")));
      return;
    }
    if (tab === "raw") {
      const search = element("input");
      search.type = "search";
      search.placeholder = tr("원문 검색", "Find in original");
      search.setAttribute("aria-label", search.placeholder);
      const views = snapshot.data.messages.map((m, i) => {
        const pre = element("pre", m.content);
        const section = element("section");
        section.append(element("h4", `${i + 1}. ${m.role}`), pre);
        return { text: m.content, pre, section, marked: false };
      });
      const show = () => {
        typing = undefined;
        const query = search.value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const pattern = query && new RegExp(query, "giu");
        for (const view of views) {
          let marked;
          let at = 0;
          if (pattern)
            for (const { 0: hit, index } of view.text.matchAll(pattern)) {
              marked ??= new DocumentFragment();
              marked.append(view.text.slice(at, index), element("mark", hit));
              at = index + hit.length;
            }
          if (marked) {
            marked.append(view.text.slice(at));
            view.pre.replaceChildren(marked);
          } else if (view.marked) view.pre.textContent = view.text;
          view.marked = Boolean(marked);
        }
      };
      search.addEventListener("input", () => {
        cancelTimer(typing);
        typing = scheduleTimer(show, 120);
      });
      const output = element("div", undefined, "ps-raw");
      output.append(...views.map((view) => view.section));
      body.append(search, output);
      return;
    }
    if (snapshot.loading) {
      status.textContent = tr(
        "원본 자료를 대조하고 있습니다. 원문과 기본 보기는 바로 사용할 수 있습니다.",
        "Matching source material. Original and Default views are available now.",
      );
      body.append(status);
      return;
    }
    const weights = Array(names.length).fill(0);
    const groups = names.map(() => ({ rows: [], structure: false }));
    const spanRules = [],
      spanCategories = [];
    const preset = presetId();
    let referenceCount = 0;
    spans.forEach((s, i) => {
      const rule = ruleCategory(s, rules, snapshot.chat, preset);
      const cat = overrides.get(i) ?? rule ?? s.cat;
      spanRules.push(rule);
      spanCategories.push(cat);
      if (s.visible && s.basis === "reference") referenceCount++;
      if (!spanWeights.has(s)) spanWeights.set(s, weight(s.text));
      const group = groups[cat];
      weights[cat] += spanWeights.get(s);
      if (s.visible) group.rows.push(i);
      else group.structure = true;
    });
    const total = (estimatedTotal ??= marinara.estimateTextTokens(
      snapshot.data.messages.map((m) => m.content).join(""),
    ));
    if (total !== Math.ceil(weights.reduce((a, b) => a + b, 0) / 100)) {
      weights.fill(0);
      spans.forEach((s, i) => {
        if (!fallbackSpanWeights.has(s)) {
          const est = marinara.estimateTextTokens(s.text);
          fallbackSpanWeights.set(s, est > 0 ? est : s.text.length > 0 ? 0.01 : 0);
        }
        weights[spanCategories[i]] += fallbackSpanWeights.get(s);
      });
    }
    const g = snapshot.data.generationInfo;
    const reported = g?.tokensLastRequestInput ?? ((g?.requestCount ?? 1) <= 1 ? g?.tokensPrompt : null);
    const heading = element(
      "p",
      reported != null
        ? `${tr("제공자 보고", "Provider reported")} ${reported.toLocaleString()} ${tr("토큰", "tokens")}`
        : tr("제공자 보고 토큰 없음", "Provider token count unavailable"),
      "ps-total",
    );
    heading.title = tr(
      "아래 분류별 수치는 텍스트 추정치입니다.",
      "Category counts below are text estimates.",
    );
    body.append(heading);
    const amounts = allocate(weights, total),
      percents = allocate(weights, 1000);
    body.append(palettePicker(root, weights));
    names.forEach((name, c) => {
      const details = element("details", undefined, "ps-category");
      const summary = element("summary");
      const swatch = element("span", undefined, "ps-category-color");
      swatch.setAttribute("aria-hidden", "true");
      swatch.style.backgroundColor = `var(--ps-${c})`;
      summary.append(
        swatch,
        `${name} · ~${amounts[c].toLocaleString()} · ${(percents[c] / 10).toFixed(1)}%`,
      );
      details.append(summary);
      const addRow = (i) => {
        const s = spans[i];
        const row = element("details", undefined, "ps-item");
        row.dataset.spanIndex = i;
        const itemHeader = element("summary", undefined, "ps-item-heading");
        const check = element("input");
        check.type = "checkbox";
        check.checked = selected.has(i);
        check.setAttribute("aria-label", tr("선택: ", "Select: ") + s.label);
        check.addEventListener("click", (e) => e.stopPropagation());
        check.addEventListener("change", () => {
          if (check.checked) selected.add(i);
          else selected.delete(i);
          bulk.hidden = selected.size === 0;
          if (bulk.hidden && editor?.trigger === bulk) closeEditor();
        });
        const actions = element("span", undefined, "ps-item-actions");
        const change = iconButton(
          tr("분류 변경", "Change category"),
          "M4 6h5m4 0h7M4 12h9m4 0h3M4 18h2m4 0h10M9 4v4m8 2v4m-7 2v4",
          () => edit(s, i, itemHeader, change),
        );
        change.setAttribute("aria-expanded", "false");
        const reset = iconButton(
          tr("임시 변경 취소", "Reset temporary change"),
          "M3 12a9 9 0 1 1 2.6 6.4M3 12V5m0 7h7",
          () => {
            remember();
            overrides.delete(i);
            render();
            focusItem(i);
          },
        );
        reset.disabled = !overrides.has(i);
        const split = iconButton(
          tr("구간 나누기", "Split passage"),
          "M9 9 3 3m6 12-6 6m18-18L9 15m12 6-8-8M7 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0m0 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
          () => splitEditor(s, i, itemHeader, split),
        );
        split.setAttribute("aria-expanded", "false");
        actions.append(change, split, reset);
        itemHeader.append(check, element("span", s.label, "ps-item-title"), actions);
        const rule = spanRules[i];
        const basis = overrides.has(i)
          ? tr("수동 지정", "Manual")
          : rule !== null
            ? tr("저장 규칙", "Saved rule")
            : s.basis === "conversation"
              ? tr("콘보방 구조 기준 추정", "Estimated from Conversation structure")
              : s.basis === "reference"
                ? tr("현재 자료 원문과 일치", "Matches current source text")
                : s.basis === "engine"
                  ? tr("엔진이 표시한 삽입 위치", "Placement reported by the Engine")
                  : s.basis === "preset"
                    ? tr("현재 프리셋 구조와 일치", "Matches the current preset structure")
                    : s.basis === "unknown"
                      ? tr(
                          "분류 미확정 · 혼합 내용일 수 있음",
                          "Unclassified · may contain mixed sources",
                        )
                      : tr("태그·제목 기준 추정", "Estimated from tags or headings");
        const detail = element(
          "p",
          `${s.role} · ${s.path.join(" / ")} · ${basis}${s.split ? tr(" · 나눈 구간", " · Split passage") : ""}`,
          "ps-basis",
        );
        row.append(itemHeader, detail, element("pre", s.text));
        details.append(row);
      };
      let filled = false;
      const fill = () => {
        if (filled) return;
        filled = true;
        groups[c].rows.forEach(addRow);
        if (groups[c].structure)
          details.append(
            element(
              "p",
              tr(
                "표시하지 않은 구조 태그와 공백도 합계에 포함됩니다.",
                "Totals include hidden structural tags and whitespace.",
              ),
              "ps-basis",
            ),
          );
      };
      // The click comes before the box opens, so it never opens empty.
      summary.addEventListener("click", fill);
      // Other ways to open it, such as assistive technology.
      details.addEventListener("toggle", fill);
      fillRows.push(fill);
      body.append(details);
    });
    const bulk = button(tr("선택 항목 일괄 분류", "Classify selected items"), () => {
      if (!selected.size) return;
      status.textContent = "";
      edit(null, -1, bulk, bulk);
    });
    bulk.hidden = selected.size === 0;
    body.append(bulk, status);
    if (snapshot.references) {
      body.append(
        element(
          "p",
          tr(
            `원본 대조: ${referenceCount}개 구간. 현재 연결 자료 기준이며, 불일치·중복은 자동 분류하지 않습니다.${snapshot.references.partial ? " 일부 자료를 읽지 못했거나 조회 한도에 도달했습니다." : ""}`,
            `Source match: ${referenceCount} passages. Uses currently linked sources; unmatched or ambiguous text is left unchanged.${snapshot.references.partial ? " Some sources were unavailable or a limit was reached." : ""}`,
          ),
          "ps-basis ps-reference-status",
        ),
      );
    }
    if (undo.length)
      body.append(
        button(tr("마지막 임시 변경 취소", "Undo last temporary change"), () => {
          const prev = undo.pop();
          spans = prev.spans;
          overrides.clear();
          prev.overrides.forEach((v, k) => overrides.set(k, v));
          selected.clear();
          render();
          tabs[0][1].focus();
          status.textContent = tr("마지막 임시 변경을 취소했습니다.", "Last temporary change undone.");
        }),
      );
  }
  try {
    render();
    dialog.firstElementChild.after(root);
  } catch {
    restore();
  }
}
async function boundedJSON(response, budget) {
  const reader = response.body.getReader();
  let size = 0,
    chunks = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (budget) {
        budget.remaining -= value.byteLength;
        if (budget.remaining < 0) throw Error("budget");
      }
      if (size > 8 * 1024 * 1024) throw Error("size");
      chunks.push(value);
    }
    if (chunks.length === 1) return JSON.parse(new TextDecoder().decode(chunks[0]));
    const all = new Uint8Array(size);
    let at = 0;
    for (const c of chunks) {
      all.set(c, at);
      at += c.length;
    }
    return JSON.parse(new TextDecoder().decode(all));
  } finally {
    void reader.cancel().catch(() => {});
  }
}
async function readSnapshot(response, chatId, body, before, seq) {
  const stale = () => !alive || seq !== sequence;
  const data = await boundedJSON(response);
  if (
    stale() ||
    !Array.isArray(data.messages) ||
    !data.messages.every((m) => m && typeof m.role === "string" && typeof m.content === "string")
  )
    return;
  const { messageId } = record(await body);
  const request = typeof messageId === "string" && messageId.length <= 512 ? { messageId } : {};
  if (stale()) return;
  const placements = record(data.advancedMemory).placements;
  const loading = data.chatMode === "roleplay" && typeof marinara.fetch === "function";
  const parsePrompt = (labels) => baseSpansFor(data, addMemoryLabels(labels, placements));
  const snapshot = {
    chat: decodeURIComponent(chatId),
    data,
    baseSpans: loading ? null : parsePrompt(labelMap()),
    loading,
  };
  pending = { snapshot, before, dialogs: null };
  attach();
  if (pending) waitTimer = scheduleTimer(stopWaiting, 60000);
  if (!snapshot.loading) return;
  const controller = (referenceController = new AbortController());
  const timer = scheduleTimer(() => controller.abort(), 8000);
  try {
    const result = await loadReferences(snapshot.chat, data, request, controller.signal, (labels) => {
      if (stale() || controller.signal.aborted) return false;
      snapshot.baseSpans = parsePrompt(labels);
      return snapshot.baseSpans.some((s) => s.visible && s.cat === 7);
    });
    if (stale()) return;
    if (result.presetId) {
      const name = result.preset?.preset?.name;
      snapshot.preset = {
        id: result.presetId,
        name: typeof name === "string" ? name.slice(0, 120) : "",
      };
    }
    if (!result.presetOnly || result.partial)
      snapshot.references = {
        matches: matchReferences(data.messages, result.candidates),
        partial: result.partial,
      };
  } catch {
    snapshot.references = { matches: [], partial: true };
  } finally {
    cancelTimer(timer);
    if (referenceController === controller) referenceController = null;
  }
  if (stale()) return;
  snapshot.baseSpans ??= parsePrompt(labelMap());
  snapshot.loading = false;
  if (active?.snapshot === snapshot) active.finishReferences();
}
// The native viewer can request another preview. Keep the opening snapshot.
function wrappedFetch(...args) {
  if (!alive) return Reflect.apply(originalFetch, this, args);
  let match = null,
    body;
  try {
    const [input, init] = args;
    const fromRequest = input instanceof Request;
    const method = init?.method || (fromRequest ? input.method : "GET");
    if (method.toUpperCase() === "POST") {
      const href = fromRequest ? input.url : String(input);
      if (href.includes("/peek-prompt")) {
        const url = new URL(href, location.href);
        if (url.origin === location.origin)
          match = url.pathname.match(/^\/api\/chats\/([^/]+)\/peek-prompt$/);
      }
      if (match && active?.dialog.isConnected) match = null;
      if (match) body = init?.body;
      if (match && fromRequest && body === undefined)
        body = boundedJSON(input.clone()).catch(() => ({}));
    }
  } catch {}
  if (!match) return Reflect.apply(originalFetch, this, args);
  if (active) restore();
  const seq = ++sequence;
  referenceController?.abort();
  stopWaiting();
  const before = new Set(document.querySelectorAll('[role="dialog"]'));
  return Reflect.apply(originalFetch, this, args).then((response) => {
    if (response.ok && alive && seq === sequence) {
      try {
        void readSnapshot(response.clone(), match[1], body, before, seq).catch(() => {});
      } catch {}
    }
    return response;
  });
}
function stopWaiting() {
  cancelTimer(waitTimer);
  waitTimer = undefined;
  pending = null;
  observeDialog();
}
function isPeekDialog(d) {
  if (!d.querySelector('input[type="search"]')) return false;
  const header = d.firstElementChild;
  if (/Assembled Prompt|프롬프트 구성/i.test(header?.textContent ?? "")) return true;
  if (!header?.hasAttribute("data-phone-toast-header")) return false;
  if (!header.querySelector("h3")) return false;
  return Boolean(
    header.querySelector("svg.lucide-copy") ||
    (d.querySelector("svg.lucide-arrow-up") && d.querySelector("svg.lucide-arrow-down")),
  );
}
const peekSelector = '[data-chat-floating-panel] [role="dialog"]';
function attach() {
  if (!alive || !settingsReady || active || !pending) return;
  const initial = !pending.dialogs;
  pending.dialogs ??= new Set(document.querySelectorAll(peekSelector));
  let dialog;
  for (const d of pending.dialogs) {
    if (!d.isConnected || !d.matches(peekSelector) || existing.has(d) || pending.before.has(d)) {
      pending.dialogs.delete(d);
    } else if (isPeekDialog(d)) {
      if (dialog) {
        dialog = null; // Wait until only one candidate remains.
        break;
      }
      dialog = d;
    }
  }
  if (dialog) {
    const { snapshot } = pending;
    pending = null;
    cancelTimer(waitTimer);
    waitTimer = undefined;
    existing.add(dialog);
    mount(dialog, snapshot);
    observeDialog();
  } else if (initial) observeDialog();
}
// Watch the page only until attachment, then watch direct ancestors for removal.
function observeDialog() {
  observer.disconnect();
  if (!alive) return;
  if (active) {
    for (let parent = active.dialog.parentElement; parent; parent = parent.parentElement)
      observer.observe(parent, { childList: true });
  } else if (pending) {
    observer.observe(document.body, { childList: true, subtree: true });
  }
}
window.fetch = wrappedFetch;
const observer = new MutationObserver((records) => {
  if (active) {
    if (!active.dialog.isConnected) {
      restore();
      observer.disconnect();
    } else {
      for (const record of records)
        for (const node of record.removedNodes) if (node.contains(active.dialog)) return observeDialog();
    }
    return;
  }
  const dialogs = pending?.dialogs;
  if (!dialogs) return;
  // Only new subtrees and changes inside a candidate can produce a viewer.
  const previousSize = dialogs.size;
  let changed = false;
  for (const record of records) {
    if (!changed && dialogs.size) {
      for (const d of dialogs)
        if (
          !d.isConnected ||
          d.contains(record.target) ||
          (record.removedNodes.length && !d.matches(peekSelector))
        ) {
          changed = true;
          break;
        }
    }
    if (record.target.matches?.(peekSelector)) dialogs.add(record.target);
    for (const node of record.addedNodes) {
      if (node.nodeType !== 1 || !node.isConnected) continue;
      if (node.matches(peekSelector)) dialogs.add(node);
      if (node.childElementCount) for (const d of node.querySelectorAll(peekSelector)) dialogs.add(d);
    }
  }
  if (changed || dialogs.size > previousSize) attach();
});
marinara.onCleanup(() => {
  alive = false;
  referenceController?.abort();
  stopWaiting();
  restore();
  if (window.fetch === wrappedFetch) window.fetch = originalFetch;
});

// Observe requests immediately, including clicks while extension storage is loading.
const stored = await settings;
if (alive) {
  palette = palettes.find(([name]) => name === stored.promptStatsPalette) ?? palettes[0];
  if (Array.isArray(stored.promptStatsRules))
    rules = stored.promptStatsRules
      .filter(
        (r) =>
          r &&
          typeof r.key === "string" &&
          Number.isInteger(r.cat) &&
          r.cat >= 0 &&
          r.cat <= 8 &&
          typeof r.chat === "string" &&
          (r.preset === undefined ||
            (typeof r.preset === "string" && r.preset.length > 0 && r.preset.length <= 512)) &&
          (r.presetName === undefined || typeof r.presetName === "string"),
      )
      .slice(0, 1000);
  settingsReady = true;
  attach();
}
