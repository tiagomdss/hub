// These rules live only inside the sandboxed email document, never in the app.
export const mailResponsiveCss = `
@media (max-width: 640px) {
  html { width:100%; }
  body {
    width:auto!important; min-width:0!important; max-width:100%!important;
    margin:0!important; padding:12px!important; box-sizing:border-box;
    overflow-wrap:anywhere;
  }
  body :is(div,section,article,p,blockquote,figure) {
    min-width:0!important; max-width:100%!important; box-sizing:border-box;
  }
  body :is(table,thead,tbody,tfoot,tr,td,th) {
    min-width:0!important; max-width:100%!important; box-sizing:border-box;
  }
  body table { width:100%!important; table-layout:auto!important; }
  body :is(td,th) { white-space:normal!important; overflow-wrap:anywhere; }
  body img {
    display:inline-block; min-width:0!important; max-width:100%!important;
    height:auto!important; max-height:none!important; object-fit:contain;
    box-sizing:border-box; vertical-align:middle;
  }
  body pre { white-space:pre-wrap!important; overflow-wrap:anywhere; }
}
`
