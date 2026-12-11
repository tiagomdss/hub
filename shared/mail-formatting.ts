// Restricted email layout values, shared by the sanitizer and regression tests.
const length = '(?:\\d{1,4}(?:\\.\\d{1,2})?(?:px|pt)|0)'
const box = new RegExp(`^${length}(?: ${length}){0,3}$`)
const color = '(?:#[a-f\\d]{3,8}|rgb\\([\\d, ]+\\))'
const border = new RegExp(`^(?:0(?:px)?|none|\\d{1,2}(?:\\.\\d{1,2})?px solid ${color})$`, 'i')

// Browsers serialize `border:0; border-left:4px solid …` as three
// independent four-side declarations. Preserve only inert, bounded tokens.
// In particular, border-image (which can initiate requests) is never allowed.
const sides = (token: string) => new RegExp(`^${token}(?:\\s+${token}){0,3}$`, 'i')
const borderWidth = '(?:0|\\d{1,2}(?:\\.\\d{1,2})?px)'
const borderStyle = '(?:none|solid)'
const borderColor = '(?:currentcolor|#[a-f\\d]{3}(?:[a-f\\d]{3})?|rgb\\(\\s*\\d{1,3}\\s*,\\s*\\d{1,3}\\s*,\\s*\\d{1,3}\\s*\\))'
export const mailBorderStyles = {
  border: [border], 'border-left': [border], 'border-right': [border],
  'border-top': [border], 'border-bottom': [border],
  'border-width': [sides(borderWidth)], 'border-style': [sides(borderStyle)],
  'border-color': [sides(borderColor)],
}

export const mailLayoutStyles = {
  // Some clients use the shorthand for a solid fill. Never allow images/URLs here.
  background: [new RegExp('^' + color + '$','i')],
  color: [/^#[a-f\d]{3,8}$/i, /^rgb\([\d, ]+\)$/],
  'background-color': [/^#[a-f\d]{3,8}$/i, /^rgb\([\d, ]+\)$/],
  'text-align': [/^(left|right|center|justify)$/],
  'font-size': [/^0$/,/^\d{1,2}(?:\.\d{1,2})?(px|pt|em)$/],
  'font-family': [/^[a-z ,"'-]+$/i],
  'font-weight': [/^(normal|bold|[1-9]00)$/],
  width: [/^\d{1,4}(?:\.\d{1,2})?(px|%)$/],
  height: [/^\d{1,4}(?:\.\d{1,2})?(px|%)$/, /^auto$/],
  'max-width': [/^\d{1,4}(?:\.\d{1,2})?(px|%)$/],
  'table-layout': [/^(auto|fixed)$/],
  'white-space': [/^(normal|nowrap|pre-wrap)$/],
  padding: [box], margin: [box, /^0(?:px)? auto$/i],
  ...Object.fromEntries(['padding','margin'].flatMap(property =>
    ['top','right','bottom','left'].map(side => [property+'-'+side,[new RegExp('^'+length+'$')]]))),
  'line-height': [/^\d{1,2}(?:\.\d{1,2})?(?:px|pt)?$/],
  ...mailBorderStyles,
  'border-radius': [box], 'border-spacing': [new RegExp(`^${length}(?: ${length})?$`)],
  'border-collapse': [/^(collapse|separate)$/],
  'vertical-align': [/^(top|middle|bottom)$/],
  'word-break': [/^(normal|break-word|break-all)$/],
  'text-decoration': [/^(none|underline)$/],
  display: [/^(block|inline|inline-block)$/],
}
