import { describe, it, expect } from 'vitest';
import { uniqueById } from '../../app/lib/uniqueById';

describe('uniqueById', () => {
  it('keeps the first of each id, in the original order', () => {
    const list = [
      { id: 3, n: 'a' },
      { id: 1, n: 'b' },
      { id: 3, n: 'c' },
      { id: 2, n: 'd' },
      { id: 1, n: 'e' },
    ];
    expect(uniqueById(list).map((x) => x.n)).toEqual(['a', 'b', 'd']);
  });

  it('treats a number id and the same id as a string as one product', () => {
    expect(uniqueById([{ id: 7 }, { id: '7' }])).toEqual([{ id: 7 }]);
  });

  it('keeps items without an id', () => {
    const list = [{ id: undefined }, { id: null }, { id: '' }, { id: 1 }];
    expect(uniqueById(list)).toHaveLength(4);
  });

  it('returns a new array and leaves the input alone', () => {
    const list = [{ id: 1 }, { id: 1 }];
    const out = uniqueById(list);
    expect(out).not.toBe(list);
    expect(list).toHaveLength(2);
  });

  it('handles an empty list', () => {
    expect(uniqueById([])).toEqual([]);
  });
});
