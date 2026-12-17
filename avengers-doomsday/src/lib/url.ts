// Prefixa caminhos de /public com o base do deploy (GitHub Pages serve em /<repo>/...).
export const asset = (p: string): string =>
  import.meta.env.BASE_URL.replace(/\/$/, '') + '/' + p.replace(/^\//, '');
