```yaml copy
jobs:
  my-job:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      id-token: write
    steps:
      - id: app-token
        uses: actions/create-github-app-token@v3
        with:
          client-id: {% raw %}${{ vars.APP_CLIENT_ID }}{% endraw %}
```
