import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getResponsiveMetrics, pickColumnCount } from '../utils/responsive';

test('getResponsiveMetrics classifies very small, compact, medium, and expanded viewports', () => {
  const xs = getResponsiveMetrics(320, 640);
  assert.equal(xs.breakpoint, 'compact');
  assert.equal(xs.isVerySmall, true);
  assert.equal(xs.isCompact, true);
  assert.equal(xs.navMode, 'bottom');
  assert.equal(xs.pagePadding, 16);

  const phone = getResponsiveMetrics(390, 844);
  assert.equal(phone.breakpoint, 'compact');
  assert.equal(phone.isVerySmall, false);
  assert.equal(phone.navMode, 'bottom');
  assert.equal(phone.pagePadding, 20);

  const tablet = getResponsiveMetrics(820, 1180);
  assert.equal(tablet.breakpoint, 'medium');
  assert.equal(tablet.isMedium, true);
  assert.equal(tablet.navMode, 'rail');
  assert.equal(tablet.contentMaxWidth, 880);

  const desktop = getResponsiveMetrics(1440, 900);
  assert.equal(desktop.breakpoint, 'expanded');
  assert.equal(desktop.isExpanded, true);
  assert.equal(desktop.navMode, 'sidebar');
  assert.equal(desktop.contentMaxWidth, 1160);
});

test('pickColumnCount selects column counts by breakpoint', () => {
  assert.equal(pickColumnCount('compact', 1, 2, 4), 1);
  assert.equal(pickColumnCount('medium', 1, 2, 4), 2);
  assert.equal(pickColumnCount('expanded', 1, 2, 4), 4);
});
