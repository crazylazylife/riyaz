#!/bin/sh
set -eu
cd "$(dirname "$0")"
npm ci --ignore-scripts
npm --prefix teaching ci --ignore-scripts
mkdir -p prototype/vendor
cd prototype/vendor
cp ../../node_modules/@mediapipe/tasks-vision/vision_bundle.mjs .
cp -R ../../node_modules/@mediapipe/tasks-vision/wasm .
fetch_model() {
  if [ ! -f "$1" ]; then curl --fail --location --retry 2 "https://storage.googleapis.com/mediapipe-models/$2" -o "$1.tmp"; mv "$1.tmp" "$1"; fi
  echo "$3  $1" | shasum -a 256 -c -
}
fetch_model face.tflite face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite b4578f35940bf5a1a655214a1cce5cab13eba73c1297cd78e1a04c2380b0152f
fetch_model hands.task hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1
fetch_model lips.task face_landmarker/face_landmarker/float16/1/face_landmarker.task 64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff
