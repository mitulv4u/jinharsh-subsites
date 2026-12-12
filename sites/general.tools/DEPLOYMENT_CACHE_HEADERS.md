# Production Cache & Compression Headers Guide

Static hosts and CDN edge proxies should compress text assets with Brotli/Gzip and apply the cache lifetimes below for maximum repeat-visit speed without stale HTML:

## 1. Netlify (`_headers`)
```text
/*.html
  Cache-Control: public, max-age=0, must-revalidate

/sw.js
  Cache-Control: public, max-age=0, must-revalidate

/*.css
  Cache-Control: public, max-age=31536000, immutable

/*.js
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400

/images/*
  Cache-Control: public, max-age=31536000, immutable

/catalog_images/*
  Cache-Control: public, max-age=31536000, immutable
```

## 2. Vercel (`vercel.json`)
```json
{
  "headers": [
    { "source": "/(.*).html", "headers": [{ "key": "Cache-Control", "value": "public, max-age=0, must-revalidate" }] },
    { "source": "/images/(.*)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] },
    { "source": "/(.*).(css|js)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=604800, stale-while-revalidate=86400" }] }
  ]
}
```

## 3. Nginx
```nginx
location ~* \.(html)$ {
  add_header Cache-Control "public, max-age=0, must-revalidate";
}
location ~* \.(webp|avif|jpg|jpeg|png|svg|css|js)$ {
  gzip_static on;
  expires 1y;
  add_header Cache-Control "public, immutable";
}
```
