import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { GARDEN_SEA_LINE } from '../../shared/types.js';
import { findObstacleAt } from './gardenObstacles.js';

describe('Garden shoreline', () => {
  it('lets cats catch a fish when dropped into the sea', () => {
    const hit = findObstacleAt(1400, GARDEN_SEA_LINE + 40);

    assert.ok(hit);
    assert.equal(hit.id, 'sea');
    assert.equal(hit.reaction, 'fish-catch');
    assert.ok(hit.anchorY < GARDEN_SEA_LINE);
    assert.ok(hit.particles.includes('🐟'));
  });

  it('does not trigger fishing before the shoreline', () => {
    assert.equal(findObstacleAt(1400, GARDEN_SEA_LINE - 1), null);
  });
});
