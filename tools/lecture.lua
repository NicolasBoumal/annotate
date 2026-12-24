-- Keep headings and math as Pandoc inlines so Quarto still handles them.
function Div(div)
  local optional = div.classes:includes('toread-optional')
  if not optional and not div.classes:includes('toread') then return end

  local blocks = div.content
  local label = optional and 'Lecture facultative' or 'À lire'
  local summary = pandoc.Inlines{pandoc.Span(label, pandoc.Attr('', {'reading-label'}))}
  if blocks[1] and blocks[1].t == 'Header' and blocks[1].level == 2 then
    local heading = blocks:remove(1)
    heading.classes:insert('reading-title')
    summary:insert(pandoc.Space())
    summary:insert(pandoc.Span(heading.content, heading.attr))
  end
  local open = optional and '' or ' open'
  blocks:insert(1, pandoc.RawBlock('html', '</summary>'))
  blocks:insert(1, pandoc.Plain(summary))
  blocks:insert(1, pandoc.RawBlock('html', '<details class="reading"' .. open .. '><summary>'))
  blocks:insert(pandoc.RawBlock('html', '</details>'))
  return div
end

function Pandoc(doc)
  local id = doc.meta['annotation-id']
  if not id then return end
  local key = pandoc.utils.stringify(id)
  if key == '' or key:find('%s') then error('Invalid annotation-id') end
  doc.blocks = pandoc.Blocks{pandoc.Div(doc.blocks, pandoc.Attr(key, {'lecture'}))}
  return doc
end
