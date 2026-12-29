// Cloudflare Pages Edge Middleware for Coordinates Press
// 1. Enforces single-hop 301 canonical apex domain, trailing slashes, and catalog alias redirects
// 2. Strips any Pages-level duplicate analytics beacon so Zone Automatic Setup records coordinatespress.com traffic cleanly

const DIRECTORY_ROUTES = new Set([
  '/books/the-borrowed-map',
  '/about',
  '/rights',
]);

const ALIAS_REDIRECTS = new Map([
  ['/catalog', '/books/the-borrowed-map/'],
  ['/catalog/', '/books/the-borrowed-map/'],
  ['/books', '/books/the-borrowed-map/'],
  ['/books/', '/books/the-borrowed-map/'],
  ['/the-borrowed-map', '/books/the-borrowed-map/'],
  ['/the-borrowed-map/', '/books/the-borrowed-map/'],
  ['/manifesto', '/about/'],
  ['/manifesto/', '/about/'],
  ['/submissions', '/rights/'],
  ['/submissions/', '/rights/'],
]);

class StripPagesBeacon {
  element(element) {
    const src = element.getAttribute('src') || '';
    if (src.includes('static.cloudflareinsights.com/beacon.min.js') && element.getAttribute('type') !== 'module') {
      element.remove();
    }
  }
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  let changed = false;

  if (url.hostname.startsWith('www.')) {
    url.hostname = url.hostname.replace(/^www\./, '');
    changed = true;
  }

  let path = url.pathname;
  if (path === '/index.html') {
    path = '/';
    changed = true;
  } else if (path.endsWith('/index.html')) {
    path = path.slice(0, -'index.html'.length);
    changed = true;
  }

  const lowerPath = path.toLowerCase();
  if (ALIAS_REDIRECTS.has(lowerPath)) {
    path = ALIAS_REDIRECTS.get(lowerPath);
    changed = true;
  } else if (DIRECTORY_ROUTES.has(lowerPath)) {
    path = lowerPath + '/';
    changed = true;
  }

  if (changed) {
    url.pathname = path;
    return Response.redirect(url.toString(), 301);
  }

  const response = await context.next();
  const contentType = response.headers.get('content-type') || '';

  if (contentType.includes('text/html') && url.hostname === 'coordinatespress.com') {
    return new HTMLRewriter()
      .on('script[data-cf-beacon]', new StripPagesBeacon())
      .transform(response);
  }

  return response;
}
