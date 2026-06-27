# BFHL Hierarchy Processor

A small Node.js REST API plus static frontend for the Chitkara Full Stack Engineering challenge.

## Project structure

- `backend/` - Express API with `POST /bfhl`
- `frontend/` - Single-page UI for submitting node relationships

## Run locally

1. Open a terminal in `e:\bajaj\backend`
2. Install dependencies:
   ```powershell
   npm install
   ```
3. Start the server:
   ```powershell
   npm start
   ```
4. Open `http://localhost:3000` in a browser

## API

`POST /bfhl`

Request body:
```json
{ "data": ["A->B", "A->C", "B->D"] }
```

The response includes `user_id`, `email_id`, `college_roll_number`, `hierarchies`, `invalid_entries`, `duplicate_edges`, and `summary`.

## Notes

- The frontend sends requests to the local `/bfhl` endpoint and renders the returned hierarchies.
- Update `backend/config.js` if you want to provide different identity values via environment variables.
