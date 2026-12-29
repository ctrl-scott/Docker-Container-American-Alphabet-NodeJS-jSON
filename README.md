# American English Alphabet

An introductory alphabet-learning application using Node.js standard libraries,
HTML, CSS, browser JavaScript, and a local JSON dictionary. No Express, database,
CDN, API key, or third-party npm dependencies are required.

## Features

- Click any of the 26 letters (A–Z).
- The selected uppercase letter appears in the large display.
- Three distinct example words beginning with that letter appear underneath.
- White page background, black text, blue accents inspired by the supplied sketch,
  and responsive letter buttons with visual separators.
- Semantic buttons, visible keyboard focus, and live results for assistive technology.
- Fixed, curated English words; clicking a letter again returns the same three words.
- Container health check, non-root user, and read-only container filesystem in Compose.

There are 78 dictionary entries in total. Most are short and familiar; X has fewer
common beginning-level examples, so the list includes x-ray, xenon, and xylophone.
The application does not use AI to invent words or provide audio pronunciation.

## Project structure

```text
american-alphabet/
|-- Dockerfile
|-- compose.yaml
|-- .dockerignore
|-- package.json
|-- server.js
|-- README.md
|-- data/
|   `-- words.json
|-- public/
|   |-- index.html
|   |-- styles.css
|   `-- app.js
`-- test/
    |-- client.test.js
    `-- server.test.js
```

## Run with Docker Compose (recommended)

Install Docker Engine with the Compose plugin on Linux or Docker Desktop on macOS.
Unzip the project, open a terminal in its root folder, then run:

```sh
docker compose up -d --build
docker compose ps
```

Open http://localhost:8080 in a browser.

Check the service and its logs:

```sh
curl http://localhost:8080/health
curl http://localhost:8080/api/words/C
docker compose logs -f alphabet
```

Stop the application:

```sh
docker compose down
```

The default published port is bound to loopback only. On a VPS, use a reverse proxy
(for example, NGINX with HTTPS) pointing to `http://127.0.0.1:8080`, or an SSH port
forward for private access. No reverse proxy or TLS certificates are included. If
you deliberately want LAN access, change the port mapping to
`"8080:3000"` and configure the host firewall for the intended network.

## Alternative: Docker without Compose

```sh
docker build -t american-alphabet .
docker run -d --name american-alphabet \
  -p 127.0.0.1:8080:3000 american-alphabet
```

Open http://localhost:8080. To stop and remove the container:

```sh
docker rm -f american-alphabet
```

This alternative packages the dictionary into the image. Rebuild and recreate the
container after changing the dictionary, or mount the data directory yourself.

## Run locally without Docker

Node.js 22 or newer is required. Node.js 24 is used by the Dockerfile.

```sh
npm start
```

Open http://localhost:3000. No `npm install` is required.

Optional: specify the local host and port in a POSIX shell.

```sh
HOST=127.0.0.1 PORT=9000 npm start
```

## JSON storage schema

The entire dictionary is stored in `data/words.json`. The schema is a JSON object
containing 26 keys: A through Z. Each key maps to an array of exactly three distinct
lowercase words. Each word must begin with its associated letter. Hyphenated words
such as x-ray are accepted.

Example excerpt (the real file also contains D through Z):

```json
{
  "A": ["ant", "apple", "arm"],
  "B": ["ball", "bear", "book"],
  "C": ["cat", "cup", "car"]
}
```

Edit the existing file to change the vocabulary. Do not remove any letter key.
The server validates the entire file at startup and rejects invalid entries.
The file is the source of truth; the browser obtains words from the server API.

Compose mounts the host `data/` directory read-only inside the container, so
edits on the host persist. After editing, restart the service to reload the JSON:

```sh
docker compose restart alphabet
docker compose logs --tail=30 alphabet
```

## HTTP API

The Node.js server reads the dictionary once at startup and returns JSON over an
HTTP endpoint. Requests are case-insensitive for a single ASCII letter.

| Method | Route | Result |
| --- | --- | --- |
| GET | / | Application page |
| GET | /api/words/A | Selected letter and three words |
| GET | /health | Health status |
| HEAD | Same routes | Headers without response body |

Example:

```sh
curl http://localhost:8080/api/words/A
```

```json
{"letter":"A","words":["ant","apple","arm"]}
```

Invalid letters return HTTP 400; unknown routes return 404; unsupported methods
return 405. The dictionary cannot be modified through the API.

## Application flow

```text
Browser                   Node.js server              JSON storage
   |                             |                          |
   |                             |<-- load at startup -----|
   |-- GET /api/words/C -------->|                          |
   |                             |-- in-memory lookup      |
   |<-- C: cat, cup, car --------|                          |
   |
   |-- display letter C and three words
```

The server loads JSON at startup using Node.js and serves HTTP requests using its
built-in HTTP module (Node.js, n.d.). JSON's keyed objects and arrays are suitable
for this simple lookup table (JSON, n.d.). Native HTML buttons provide the
interactive controls and keyboard semantics (MDN contributors, n.d.). The
Dockerfile describes how to package the project, while Compose defines its
runtime configuration (Docker, n.d.-a, n.d.-b).

## Testing and limitations

```sh
npm test
```

All nine automated tests passed with Node.js v24.24.0. They cover all 26 API
responses, the JSON validation rules, invalid requests, static assets, the health
endpoint, all 26 front-end click handlers using a DOM test double, stale responses,
and the error state. The application was not visually tested in a full browser
because the available Chromium installation could not launch. Docker was not
installed in the test environment, so the image build and Compose startup have
not been run. The Docker configuration is intended for a standard local or VPS
deployment, not a complete production security or accessibility audit.

## References (APA 7th edition)

Docker. (n.d.-a). *Docker Compose*. Docker Docs.
https://docs.docker.com/compose/

Docker. (n.d.-b). *Dockerfile overview*. Docker Docs.
https://docs.docker.com/build/concepts/dockerfile/

JSON. (n.d.). *Introducing JSON*. https://www.json.org/

MDN contributors. (n.d.). *\<button>: The Button element*. MDN Web Docs.
https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/button

Node.js. (n.d.). *HTTP (Node.js v24 documentation)*.
https://nodejs.org/docs/latest-v24.x/api/http.html


Generated with ChatGPT and a FreeForm "blueprint"