// Tańce klatka po klatce, z pozami jak u maskotki w terminalu:
// przysiad, wyskok z łapkami w górze, spojrzenia na boki.
(function (root) {
  const FRAME_MS = 80;
  const pose = (x = 0, y = 0, arms = 'down', look = 0, tilt = 0) => ({ x, y, arms, look, tilt });
  const hold = (frame, n) => Array(n).fill(frame);
  const times = (n, frames) => Array(n).fill(frames).flat();

  const JUMP = [...hold(pose(0, 1), 2), ...hold(pose(0, -2.5, 'up'), 3), ...hold(pose(), 2)];
  const DANCES = {
    skok: times(4, JUMP),
    rozgladanie: times(2, [
      ...hold(pose(2, 0, 'right', 1), 5), pose(0, 1), ...hold(pose(-2, 0, 'left', -1), 5), pose(0, 1), ...hold(pose(0, -1.5, 'up'), 3), pose(),
    ]),
    bujanie: times(5, [
      ...hold(pose(-2.5, 0, 'left', -1, -9), 2), ...hold(pose(0, -0.8, 'up'), 2), ...hold(pose(2.5, 0, 'right', 1, 9), 2), ...hold(pose(0, -0.8, 'up'), 2),
    ]),
    disco: [
      ...times(4, [...hold(pose(1, 0, 'right', 1, 6), 2), ...hold(pose(1, 1, 'down', 1), 2)]),
      ...times(4, [...hold(pose(-1, 0, 'left', -1, -6), 2), ...hold(pose(-1, 1, 'down', -1), 2)]),
      ...JUMP,
    ],
  };

  const danceMs = (name) => DANCES[name].length * FRAME_MS;
  const danceAt = (name, t) => DANCES[name][Math.floor(t / FRAME_MS)] ?? null;

  const api = { DANCES, FRAME_MS, danceMs, danceAt };
  if (typeof module === 'object') module.exports = api;
  else root.dances = api;
})(this);
