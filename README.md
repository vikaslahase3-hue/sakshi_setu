# साक्षी सेतू (Sakshi Setu)
Court witness requests to the SDPO office, Khamgaon.

## Run locally (demo)
    cd public && python3 -m http.server 8000
Open http://localhost:8000 . Users court1..court8 and sdpo, password demo123.

## Go live on Firebase
1. console.firebase.google.com: Add project.
2. Authentication: enable Email/Password, then add 8 court users and 1 SDPO user.
3. Firestore Database: create (region asia-south1, Mumbai).
4. For each user add document users/<User UID>:
   court: role="court", station="<exact name from config.js>"
   SDPO: role="police"
5. Project settings > Your apps > Web: copy the config into public/config.js.
6. In this folder:
       npm install -g firebase-tools
       firebase login
       firebase use --add
       firebase deploy
Your site: https://<project-id>.web.app

## Put on GitHub (keep the repository private)
    git init && git add . && git commit -m "First version"
    git branch -M main
    git remote add origin https://github.com/<you>/sakshi-setu.git
    git push -u origin main
