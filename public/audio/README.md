# Recorded voice clips

This folder is empty on purpose. Kindring speaks every line with Twilio's voice on a real call and
with the browser's own voice on screen.

To use a recording by a native speaker for a fixed line (a line with no name, time or number in it),
save it as `public/audio/<code>/<lineId>.mp3`, for example `public/audio/es/nurseComing.mp3`. The
codes are `en`, `es`, `zh`, `vi`, `ko` and `tl`. Line names and wording are in
`server/script/dose-call.js`. If you change a line there, record it again or delete the clip: an old
clip would say the old words.
