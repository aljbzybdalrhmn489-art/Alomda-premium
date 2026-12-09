/**
 * The CSS for the merchant's own login-window artwork (theme setting
 * `login_art_image`), or `null` to keep the theme's built-in drawing. Only an
 * http(s) or protocol-relative image URL is used, quoted as a CSS string, so
 * a setting value can't break out of the rule or the `<style>` element.
 */
export function loginArtCss(url: unknown): string | null {
  if (typeof url !== 'string') return null;
  const value = url.trim();
  if (!/^(https?:)?\/\//i.test(value) || /[<>"'\\\s()]/.test(value)) return null;
  return `.theme-rukn salla-modal.s-login-modal{--rk2-login-art:url("${value}")}`;
}
