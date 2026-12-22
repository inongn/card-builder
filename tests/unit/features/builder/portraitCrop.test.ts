import { describe, expect, it } from 'vitest';
import { initialCrop, moveCrop, zoomCrop } from '../../../../src/features/builder/portraitCrop';

const tall = { width: 600, height: 1000 };

describe('portrait crop', () => {
  it('starts as the largest square, at the top of a tall picture and the middle of a wide one', () => {
    expect(initialCrop(tall)).toEqual({ x: 0, y: 0, side: 600 });
    expect(initialCrop({ width: 1000, height: 600 })).toEqual({ x: 200, y: 0, side: 600 });
  });
  it('moves within the picture', () => {
    expect(moveCrop(tall, initialCrop(tall), 50, 100)).toEqual({ x: 0, y: 100, side: 600 });
    expect(moveCrop(tall, initialCrop(tall), 0, 9999)).toEqual({ x: 0, y: 400, side: 600 });
  });
  it('zooms around the centre and stays inside when zooming back out', () => {
    const zoomed = zoomCrop(tall, initialCrop(tall), 2);
    expect(zoomed).toEqual({ x: 150, y: 150, side: 300 });
    expect(zoomCrop(tall, moveCrop(tall, zoomed, 999, 999), 1)).toEqual({ x: 0, y: 400, side: 600 });
  });
});
