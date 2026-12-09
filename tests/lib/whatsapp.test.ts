import { describe, it, expect } from 'vitest';
import { whatsappChatUrl } from '../../app/lib/whatsapp';

const MSG = 'السلام عليكم، أود الاستفسار عن منتجات المتجر';
const ENC = encodeURIComponent(MSG);

describe('whatsappChatUrl', () => {
  it.each([
    ['966500000000', 'https://wa.me/966500000000'],
    ['+966 50 000 0000', 'https://wa.me/966500000000'],
    ['00966-50-000-0000', 'https://wa.me/966500000000'],
    [966500000000, 'https://wa.me/966500000000'],
  ])('builds the official wa.me link from %s', (value, url) => {
    expect(whatsappChatUrl(value)).toBe(url);
  });

  it('adds the pre-filled message, URL-encoded with %20 for spaces', () => {
    expect(whatsappChatUrl('966500000000', MSG)).toBe(`https://wa.me/966500000000?text=${ENC}`);
    expect(whatsappChatUrl('966500000000', 'Hello there')).toBe('https://wa.me/966500000000?text=Hello%20there');
  });

  it('leaves the message out when it is blank', () => {
    expect(whatsappChatUrl('966500000000', '   ')).toBe('https://wa.me/966500000000');
  });

  it('keeps a WhatsApp link, adding the message unless it already has one', () => {
    expect(whatsappChatUrl('https://wa.me/966500000000', MSG)).toBe(`https://wa.me/966500000000?text=${ENC}`);
    expect(whatsappChatUrl('http://api.whatsapp.com/send?phone=966500000000', 'Hi')).toBe(
      'https://api.whatsapp.com/send?phone=966500000000&text=Hi'
    );
    expect(whatsappChatUrl('https://wa.me/966500000000?text=Hey', MSG)).toBe('https://wa.me/966500000000?text=Hey');
  });

  it.each([
    ['empty', ''],
    ['null', null],
    ['an object', {}],
    ['a local number (no country code is guessed)', '0500000000'],
    ['too short', '12345'],
    ['too long', '1234567890123456'],
    ['letters', 'whatsapp me'],
    ['a link to another site', 'https://example.com/966500000000'],
    ['a broken link', 'https://'],
  ])('gives nothing for %s', (_name, value) => {
    expect(whatsappChatUrl(value)).toBeUndefined();
  });
});
