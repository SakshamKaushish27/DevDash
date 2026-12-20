# DevDash

DevDash is a responsive GitHub profile dashboard. Search for any public GitHub username to see profile details, popular repositories, primary language usage, and recent public events. Personal daily goals and the theme preference are saved in your browser.

## Run locally

No build step, package installation, or API token is required.

1. Open `index.html` in a modern browser, or serve this folder with any static file server.
2. Search for a GitHub username.

For example, from this folder you can run `python -m http.server 8000` and visit `http://localhost:8000`.

The app uses the unauthenticated GitHub REST API, so requests are subject to GitHub's public API rate limits. Chart.js and the fonts are loaded from CDNs; an internet connection is needed for those assets and for GitHub profile data.



# Further Expansions #

I am planning to add something like this to the radar chart to show the person's capabilities in the field. Like it will have the following things to keep in mind:
-> Core concepts
-> Languages
-> Projects

.. I am still trying to fit other concepts though i have not given a mind to it yet.

# To Do#
Add a graph to showcase the overall ability of a individual as a coder.
