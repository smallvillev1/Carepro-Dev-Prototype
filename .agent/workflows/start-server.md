---
description: Start the CarePro development server
---

# Start CarePro Server

This workflow starts the Node.js development server for the CarePro application.

## Steps

// turbo
1. Start the server:
```bash
cd server && npm start
```

The server will run on http://localhost:3000/

**Note**: Keep the terminal window open to keep the server running. Press `Ctrl+C` to stop the server when needed.

## Troubleshooting

- If port 3000 is already in use, check for other running Node processes
- If you see "Terminate batch job (Y/N)?", answer "N" to keep the server running
- The server auto-loads on file changes if you're using nodemon
