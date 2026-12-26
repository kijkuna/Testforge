# Publish Testforge on GitHub Pages

The app runs directly from the repository root. No build step is needed. The root .gitignore excludes dist, examples and tests. Keep these folders locally for development.

## Create a clean first commit

The current working directory already has Git history that contains files from the excluded folders. To keep those files out of the **entire public history**, create a fresh copy in a new directory. Run the following from the Testforge root in one shell. The original project and its commits stay intact.

```sh
publish_dir="$(mktemp -d ../testforge-public.XXXXXX)" &&
rsync -a --exclude='/.git' --exclude='/dist' --exclude='/examples' --exclude='/tests' --exclude='.DS_Store' ./ "$publish_dir/" &&
cd "$publish_dir" &&
git init -b main &&
git add . &&
git status --short
```

Review the file list before committing. Include index.html, app.js, styles.css, src and assets. The public source includes the Answer Time extension. To generate its local installation archive later, use the packaging command in the README.

```sh
git commit -m "Initial Testforge release"
```

## Keep the existing history instead

Only use this alternative if it is acceptable for old commits to contain files from the excluded directories. Start from the original project root. The cached removal leaves the local files on disk.

```sh
git rm -r --cached --ignore-unmatch -- dist examples tests
git add .
git status --short
git commit -m "Update Testforge and exclude local development files"
```

## Publish the chosen repository

Run these commands from the directory you committed. They assume a new public GitHub repository named testforge and no existing origin. On macOS install GitHub CLI with `brew install gh` if needed. Sign in with `gh auth login` and confirm the intended account with `gh auth status`.

```sh
gh repo create testforge --public --source=. --remote=origin --push &&
gh api --method POST 'repos/{owner}/{repo}/pages' \
  -f 'source[branch]=main' -f 'source[path]=/'
gh api 'repos/{owner}/{repo}/pages' --jq .html_url
```

Alternatively, create an empty GitHub repository, then use `git remote add origin https://github.com/YOUR_USERNAME/testforge.git` and `git push -u origin main`. Under Settings → Pages choose Deploy from a branch, main and / (root). Future releases from that directory use `git push origin main` after committing changes. A separate public copy needs to be updated from your development folder first.

See [GitHub CLI repository creation](https://cli.github.com/manual/gh_repo_create) and the [GitHub Pages API](https://docs.github.com/en/rest/pages/pages#create-a-github-pages-site).
