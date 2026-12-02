import type { PictureSource } from "./Interfaces/PictureSource";

/**
 * The main window never loads remote images (its CSP keeps to its own); the whiteboard's frame scheme does, so a picture is
 * shown in a frame of its own. A model rarely knows an exact image link, so given words, or when its link fails, the
 * frame asks Wikimedia Commons' open search and shows the first picture it finds.
 */
export class PictureDocument
{
  /** Commons' search for pictures (`origin=*`: anonymous CORS, so the frame may ask from its own opaque origin). */
  private static readonly SEARCH =
    "https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=8&prop=imageinfo&iiprop=url&iiurlwidth=1280&gsrsearch=";

  static of(source: PictureSource): string | null
  {
    const url = PictureDocument.webLink(source.url);
    const query = source.query?.trim() ?? "";

    if (url === null && query.length === 0) {
      return null;
    }

    const escape = (text: string): string => text.replace(/&/gu, "&amp;").replace(/"/gu, "&quot;").replace(/</gu, "&lt;");
    const literal = (value: string): string => JSON.stringify(value).replace(/</gu, "\\u003c");

    const script = `(()=>{const img=document.querySelector("img");const query=${literal(query)};const alt=${literal(source.alt)};let searched=false;`
      + `const giveUp=()=>{img.removeAttribute("src");img.alt=alt;};`
      + `const search=async()=>{if(searched||!query){giveUp();return;}searched=true;`
      + `try{const answer=await fetch(${literal(PictureDocument.SEARCH)}+encodeURIComponent(query+" filetype:bitmap"));const data=await answer.json();`
      + `const pages=Object.values((data.query&&data.query.pages)||{}).sort((a,b)=>a.index-b.index);`
      + `const found=pages.map((page)=>page.imageinfo&&page.imageinfo[0]&&(page.imageinfo[0].thumburl||page.imageinfo[0].url)).find(Boolean);`
      + `if(found){img.src=found;}else{giveUp();}}catch{giveUp();}};`
      + `img.addEventListener("error",search);if(!img.getAttribute("src")){search();}})()`;

    return `<!doctype html><html><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><style>html,body{margin:0;height:100%;background:transparent}img{display:grid;place-items:center;width:100%;height:100%;object-fit:${source.fit};color:gray;font:13px system-ui,sans-serif;text-align:center}</style></head><body><img${
      url === null ? "" : ` src="${escape(url)}"`
    } alt=""><script>${script}</script></body></html>`;
  }

  private static webLink(url: string | null): string | null
  {
    if (url === null) {
      return null;
    }

    try {
      const link = new URL(url);

      return link.protocol === "https:" || link.protocol === "http:" ? link.href : null;
    } catch {
      return null;
    }
  }
}
