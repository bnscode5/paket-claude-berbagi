-- callouts.lua — ubah fenced div jadi kotak berwarna di PDF
-- Pakai di Markdown:
--   ::: note
--   Isi catatan
--   :::
-- Kelas: note, tip, warning, danger, rumus (beri judul via title="...")

local colors = { note = "notecolor", tip = "tipcolor", warning = "warncolor", danger = "dangercolor" }
local labels = { note = "Catatan", tip = "Tips", warning = "Perhatian", danger = "Bahaya" }

function Div(el)
  if not FORMAT:match("latex") then return nil end

  for cls, color in pairs(colors) do
    if el.classes:includes(cls) then
      local title = el.attributes["title"] or labels[cls]
      local blocks = { pandoc.RawBlock("latex", "\\begin{callout}[title={" .. title .. "}]{" .. color .. "}") }
      for i = 1, #el.content do blocks[#blocks + 1] = el.content[i] end
      blocks[#blocks + 1] = pandoc.RawBlock("latex", "\\end{callout}")
      return blocks
    end
  end

  if el.classes:includes("rumus") then
    local title = el.attributes["title"] or "Rumus"
    local blocks = { pandoc.RawBlock("latex", "\\begin{rumusbox}[title={" .. title .. "}]") }
    for i = 1, #el.content do blocks[#blocks + 1] = el.content[i] end
    blocks[#blocks + 1] = pandoc.RawBlock("latex", "\\end{rumusbox}")
    return blocks
  end

  if el.classes:includes("pagebreak") then
    return pandoc.RawBlock("latex", "\\newpage")
  end
  return nil
end
