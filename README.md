# Jhevo Mahija Portfolio

Portfolio website built with Flask. The HTML template is the single source of truth for page content.

## Project structure

- `templates/index.html` — all visible portfolio content, including projects and certificate cards.
- `static/css/style.css` — layout, responsive styling, and themes.
- `static/js/main.js` — UI interactions only: animations/reveal effects, navigation, dark/light mode, contact form behavior, and language switching.
- `static/js/translator.js` — shared automatic translation utility used by `main.js`.
- `app.py` — Flask server, contact endpoint, and translation proxy.
- `data/messages.json` — saved contact messages.
- `static/images/` — profile and technology images.

## Run locally

```bash
pip install -r requirements.txt
python app.py
```

Open `http://127.0.0.1:5000`.

## Editing content

Edit the relevant HTML directly in `templates/index.html`:

- Projects: find the `projectsGrid` section and duplicate/edit an `<article class="project-card">`.
- Certificates: find the `certificatesGrid` section and add an `<article class="certificate-card">`.
- Profile, education, skills, journey, and contact copy: edit the corresponding HTML text.

No project or certificate JSON file is required. No per-item English translation is required. The language button automatically translates the text currently in the HTML through the shared translation endpoint. Automatic translation requires an internet connection and may fall back to the original Indonesian text if the public translation service is unavailable or rate-limited.

## Notes

Keep technology names, product names, and proper nouns as written in the HTML. The translator caches successful translations in the browser to reduce repeat requests.
