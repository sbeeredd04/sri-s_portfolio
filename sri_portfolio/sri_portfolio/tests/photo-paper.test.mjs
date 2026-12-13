import test from "node:test";
import assert from "node:assert/strict";
import { counterSample, fitOnPhotoPaper, readPhotoProof, tonePhotoPaper } from "../app/lib/home-photo-proof.mjs";

test("the 9 by 6 print fits landscape and portrait negatives inside real margins", () => {
  for (const [w,h] of [[390,844],[1280,800],[1920,1080],[700,700]]) {
    const fit = fitOnPhotoPaper(w,h);
    assert.ok(fit.x >= 25 && fit.y >= 29);
    assert.ok(Math.abs(fit.width*h/w-fit.height) < 1.5);
    assert.ok(1080-fit.x-fit.width >= 25 && 720-fit.y-fit.height >= 29);
  }
});

test("the warm black-and-white process preserves luminance order, paper headroom and alpha", () => {
  const colors = new Uint8ClampedArray([0,0,0,255, 0,0,255,255, 255,0,0,255, 0,255,0,255, 255,255,255,255]);
  tonePhotoPaper(colors);
  let previous = -1;
  for (let i=0;i<colors.length;i+=4) {
    assert.ok(colors[i] > previous);
    assert.ok(Math.abs(colors[i]-colors[i+2]) <= 10 && colors[i] < 255);
    assert.equal(colors[i+3],255);
    previous = colors[i];
  }
});

test("expired, corrupted or unrelated tab data uses the station sample", () => {
  const read = value => readPhotoProof({getItem:() => value});
  for (const record of [null, "{", JSON.stringify({lens:"photo-wide",src:"https://example.com/img"}), JSON.stringify({lens:"other",src:"data:image/jpeg;base64,eA=="})]) {
    assert.equal(read(record),counterSample);
  }
  assert.equal(readPhotoProof({getItem(){throw Error("no storage");}}),counterSample);
  const photo={lens:"photo-detail",src:"data:image/jpeg;base64,/9j/AA=="};
  assert.deepEqual(read(JSON.stringify(photo)),{...photo,visitor:true});
});
