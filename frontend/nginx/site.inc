root /usr/share/nginx/html;
index index.html;

# Same limit as the JSON body parser of the API (question imports).
client_max_body_size 6m;

add_header Cache-Control $cache_control;
add_header Strict-Transport-Security $hsts always;
add_header X-Content-Type-Options nosniff always;
add_header Referrer-Policy strict-origin-when-cross-origin always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
# Angular inserts component styles as <style> elements.
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'" always;

location /api/ {
    # The API sets its own headers.
    add_header_inherit off;
    proxy_pass http://api;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_set_header Host $http_host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $public_scheme;

    # Study material. Same limit as MAX_UPLOAD_BYTES in the API.
    location ~ ^/api/admin/topics/[0-9a-f-]+/documents$ {
        client_max_body_size 30m;
        proxy_pass http://api;
    }

    # A copy of the bank and the progress. Same limit as the API.
    location ~ ^/api/copy(/merge)?$ {
        client_max_body_size 64m;
        proxy_pass http://api;
    }
}

location = /manifest.webmanifest {
    types {}
    default_type application/manifest+json;
}

# A missing file is a 404, never the index page.
location ~ \.[a-z0-9]+$ {
    try_files $uri =404;
}

location / {
    try_files $uri /index.html;
}
