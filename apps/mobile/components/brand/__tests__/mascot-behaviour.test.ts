import { gazeOffset, idleFor, reducedMove, tapMove } from '@/components/brand/mascot-behaviour';

const on = { alive: true, reduceMotion: false };

describe('idleFor', () => {
  it('breathes, blinks and twitches an awake cat', () => {
    expect(idleFor('neutral', on)).toEqual({
      breathMs: 3000,
      blinkEvery: [2400, 6000],
      twitchEvery: [5000, 11000],
    });
  });

  it('lets a sleepy cat breathe slowly with its eyes shut', () => {
    expect(idleFor('sleepy', on)).toEqual({
      breathMs: 4200,
      blinkEvery: null,
      twitchEvery: [9000, 16000],
    });
  });

  it('never blinks eyes the coin hides', () => {
    expect(idleFor('hidden', on)?.blinkEvery).toBeNull();
  });

  it('keeps a cat still unless the caller asks for life, and always under Reduce Motion', () => {
    expect(idleFor('neutral', { alive: false, reduceMotion: false })).toBeNull();
    expect(idleFor('neutral', { alive: true, reduceMotion: true })).toBeNull();
  });
});

describe('tapMove', () => {
  it('hops, tosses the coin when celebrating, and only flicks an ear when asleep', () => {
    expect(tapMove('neutral')).toBe('hop');
    expect(tapMove('happy')).toBe('hop');
    expect(tapMove('celebrate')).toBe('toss');
    expect(tapMove('sleepy')).toBe('twitch');
  });
});

describe('reducedMove', () => {
  it('turns a peek into a fade and stills every other move', () => {
    expect(reducedMove('peek')).toBe('fade');
    expect(reducedMove('hop')).toBeNull();
    expect(reducedMove('toss')).toBeNull();
    expect(reducedMove('blink')).toBeNull();
  });
});

describe('gazeOffset', () => {
  it('looks straight ahead with no finger offset', () => {
    expect(gazeOffset(0, 0, 100)).toEqual([0, 0]);
  });

  it('looks partway toward a near finger', () => {
    expect(gazeOffset(30, 40, 100)).toEqual([1.5, 1.6]);
  });

  it('holds at the edge of its travel past reach', () => {
    expect(gazeOffset(-300, 0, 100)).toEqual([-5, 0]);
    expect(gazeOffset(0, 500, 100)).toEqual([0, 4]);
  });
});
