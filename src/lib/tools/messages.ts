// UI text for pure-module results.
import type { Dict } from '../i18n/en.ts';
import type { RangeError } from '../pdf/ranges.ts';

export function rangeMessage(d: Dict, e: RangeError) {
	switch (e.kind) {
		case 'empty':
			return d.ranges.empty;
		case 'syntax':
			return d.ranges.syntax(e.part);
		case 'outOfRange':
			return d.ranges.outOfRange(e.part, e.max);
		case 'reversed':
			return d.ranges.reversed(e.part);
	}
}
