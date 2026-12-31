Run npm run
npm run dev
npm run lint
npm run build
{ echo "=== TREE ==="; find . -maxdepth 3 -not -path './.git*' -not -path './node_modules*' -not -path './venv*' -not -path './__pycache__*' | sort; for f in README.md package.json pyproject.toml requirements.txt Cargo.toml go.mod Makefile Dockerfile docker-compose.yml .github/workflows/*.yml .github/workflows/*.yaml; do [ -f "$f" ] && { echo ""; echo "=== $f ==="; cat "$f"; }; done; }
{ echo "=== TREE ==="; find . -maxdepth 3 \( -name .git -o -name node_modules -o -name venv -o -name .venv -o -name __pycache__ \) -prune -o -print | sort; for f in README* package.json pyproject.toml requirements*.txt Cargo.toml go.mod Makefile Dockerfile docker-compose*.yml .github/workflows/*.yml .github/workflows/*.yaml; do [ -f "$f" ] && printf '\n=== %s ===\n' "$f" && cat "$f"; done; }
npm install
createdb telepora
psql "$DATABASE_URL" -f db/001_core.sql
psql "$DATABASE_URL" -f db/002_connect.sql
