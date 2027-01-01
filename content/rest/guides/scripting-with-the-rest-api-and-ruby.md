---
title: Scripting with the REST API and Ruby
shortTitle: Script with Ruby
intro: Learn how to write a script using the Octokit.rb SDK to interact with the REST API.
versions:
  fpt: '*'
  ghes: '*'
  ghec: '*'
category:
  - Build apps and integrations
contentType: tutorials
---

## About Octokit.rb

If you want to write a script using Ruby to interact with the {% data variables.product.company_short %} REST API, {% data variables.product.company_short %} recommends that you use the Octokit.rb SDK. Octokit.rb is maintained by {% data variables.product.company_short %}. The SDK implements best practices and makes it easier for you to interact with the REST API via Ruby. For more information about Octokit.rb, see [the Octokit.rb README](https://github.com/octokit/octokit.rb/#readme).

## Prerequisites

This guide assumes that you are familiar with Ruby and the {% data variables.product.company_short %} REST API. For more information about the REST API, see [AUTOTITLE](/rest/using-the-rest-api/getting-started-with-the-rest-api).

Install the `octokit` gem with `gem install octokit`. To load the library in your script, use `require 'octokit'`. For more information about different installation methods, see [the Octokit.rb README's Installation section](https://github.com/octokit/octokit.rb/#installation).

{% ifversion ghes %}
Before you run the examples, set the `OCTOKIT_API_ENDPOINT` environment variable to `https://HOSTNAME/api/v3/`. Replace `HOSTNAME` with the name of {% data variables.location.product_location %}.
{% endif %}

## Instantiating and authenticating

> [!WARNING]
> Treat your authentication credentials like a password.
>
> To keep your credentials secure, you can store your credentials as a secret and run your script through {% data variables.product.prodname_actions %}. For more information, see [AUTOTITLE](/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets).
{% ifversion ghec or fpt %}
>
> You can also store your credentials as a {% data variables.product.prodname_codespaces %} secret and run your script in {% data variables.product.prodname_codespaces %}. For more information, see [AUTOTITLE](/codespaces/managing-your-codespaces/managing-your-account-specific-secrets-for-github-codespaces).
{% endif %}
>
> If {% ifversion ghec or fpt %}these options are not possible{% else %}this is not possible{% endif %}, consider using another CLI service to store your credentials securely.

### Authenticating with a {% data variables.product.pat_generic %}

If you want to use the {% data variables.product.company_short %} REST API for personal use, you can create a {% data variables.product.pat_generic %}. For more information about creating a {% data variables.product.pat_generic %}, see [AUTOTITLE](/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens).

First, require the `octokit` library. Then, create an instance of `Octokit::Client` by passing your {% data variables.product.pat_generic %} as the `access_token` option. The following example reads your {% data variables.product.pat_generic %} from the `TOKEN` environment variable.

```ruby copy
require 'octokit'

octokit = Octokit::Client.new(access_token: ENV.fetch('TOKEN'))
```

### Authenticating with a {% data variables.product.prodname_github_app %}

If you want to use the API on behalf of an organization or another user, {% data variables.product.company_short %} recommends that you use a {% data variables.product.prodname_github_app %}. If an endpoint is available to {% data variables.product.prodname_github_apps %}, the REST reference documentation for that endpoint will indicate what type of {% data variables.product.prodname_github_app %} token is required. For more information, see [AUTOTITLE](/apps/creating-github-apps/registering-a-github-app/registering-a-github-app) and [AUTOTITLE](/apps/creating-github-apps/authenticating-with-a-github-app/about-authentication-with-a-github-app).

To authenticate as an installation, first obtain a JSON Web Token (JWT) for your app. See [AUTOTITLE](/apps/creating-github-apps/authenticating-with-a-github-app/obtaining-a-json-web-token-jwt-for-a-github-app).

Set the `APP_JWT` environment variable to the JWT and `INSTALLATION_ID` to the ID of the installation. You can get an installation ID with the `GET /users/{username}/installation`, `GET /repos/{owner}/{repo}/installation`, or `GET /orgs/{org}/installation` endpoints. For more information, see [AUTOTITLE](/rest/apps/apps).

The first client uses the JWT to request an installation access token. The second client uses that token to make requests on behalf of the installation.

```ruby copy
require 'octokit'

app = Octokit::Client.new(bearer_token: ENV.fetch('APP_JWT'))
installation = app.create_app_installation_access_token(ENV.fetch('INSTALLATION_ID'))
octokit = Octokit::Client.new(access_token: installation.token)
```

### Authenticating in {% data variables.product.prodname_actions %}

If you want to use the API in a {% data variables.product.prodname_actions %} workflow, {% data variables.product.company_short %} recommends that you authenticate with the built-in `GITHUB_TOKEN` instead of creating a token. You can grant permissions to the `GITHUB_TOKEN` with the `permissions` key. For more information about `GITHUB_TOKEN`, see [AUTOTITLE](/actions/concepts/security/github_token).

If your workflow needs to access resources outside of the workflow's repository, then you will not be able to use `GITHUB_TOKEN`. In that case, store your credentials as a secret and replace `GITHUB_TOKEN` in the examples below with the name of your secret. For more information about secrets, see [AUTOTITLE](/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets).

If you use the `run` keyword to execute your Ruby script in your {% data variables.product.prodname_actions %} workflows, you can store the value of `GITHUB_TOKEN` as an environment variable. Your script can access the environment variable as `ENV['VARIABLE_NAME']`.

For example, this workflow step stores `GITHUB_TOKEN` in an environment variable called `TOKEN`:

```yaml
- name: Run script
  env:
    TOKEN: {% raw %}${{ secrets.GITHUB_TOKEN }}{% endraw %}
  run: |
    ruby .github/actions-scripts/use-the-api.rb
```

The script that the workflow runs uses `ENV['TOKEN']` to authenticate:

```ruby copy
require 'octokit'

octokit = Octokit::Client.new(access_token: ENV['TOKEN'])
```

### Instantiating without authentication

You can use the REST API without authentication, although you will have a lower rate limit and will not be able to use some endpoints. To create an instance of `Octokit::Client` without authenticating, do not pass the `access_token` option.

```ruby copy
require 'octokit'

octokit = Octokit::Client.new
```

## Making requests

The following examples use the `octokit` client you created above.

### Making requests by HTTP method and path

Use the method that corresponds to the HTTP verb, such as `get` or `post`. Pass the path to the endpoint as the first argument. For example, to request two issues from the `github/docs` repository, pass `per_page` as a query parameter.

```ruby copy
issues = octokit.get("repos/github/docs/issues", per_page: 2)
```

For a `POST` request, pass the body parameters after the path. To set request headers, use the `headers` option. This example renders Markdown as HTML.

```ruby copy
html = octokit.post(
  "markdown",
  text: "Hello **world**",
  headers: { "Accept" => "application/vnd.github+json" }
)
```

### Using endpoint methods

Octokit.rb also provides methods for specific endpoints. For example, you can use `issues` to make the same request as the `get` example above.

```ruby copy
issues = octokit.issues("github/docs", per_page: 2)
```

### Making paginated requests

By default, `octokit.issues` returns one page of results. To collect results from multiple pages in a single array, enable `auto_paginate`.

```ruby copy
octokit.auto_paginate = true
issues = octokit.issues("github/docs", per_page: 100)
octokit.auto_paginate = false
```

Octokit.rb follows each `next` link while you have requests remaining. If a successful response reports that you have no requests left, Octokit.rb returns the results collected so far, even if more pages are available. If the API rejects a request for the next page because you exceeded a rate limit, Octokit.rb raises an error. See [Handling rate limit errors](#handling-rate-limit-errors).

To stop early, use `get` to fetch the first page, then follow the `next` link on each response. This example stops when it finds an issue with "test" in the title or runs out of pages.

```ruby copy
octokit.get("repos/github/docs/issues", per_page: 100)
page = octokit.last_response

loop do
  match = page.data.find { |issue| issue.title.include?("test") }
  if match
    puts match.title
    break
  end

  break unless page.rels[:next]
  page = page.rels[:next].get
end
```

For more information about pagination, see [AUTOTITLE](/rest/using-the-rest-api/using-pagination-in-the-rest-api).

## Catching errors

### Catching all errors

If the REST API returns an error, Octokit.rb raises an exception. Use `rescue Octokit::Error` to handle API errors. You can access the HTTP status code and response headers with `response_status` and `response_headers`.

```ruby copy
begin
  files = octokit.pull_request_files("github/docs", 22809)
rescue Octokit::Error => error
  warn error.message
end
```

### Handling intended error codes

Some endpoints use a `4xx` status code to indicate an expected result. For example, `GET /user/starred/{owner}/{repo}` returns `404` if you haven't starred the repository. The `starred?` method handles this response for you and returns `false`. Use an authenticated client for this request.

```ruby copy
if octokit.starred?("github/docs")
  puts "You have starred the repository."
else
  puts "You have not starred the repository."
end
```

### Handling rate limit errors

If you exceed your primary rate limit, the REST API returns a `403` or `429` status code and sets the `x-ratelimit-remaining` header to `0`. The `x-ratelimit-reset` header indicates when the rate limit resets, in UTC epoch seconds.

This example retries a read request once after the reset time. It propagates other errors to the caller.

```ruby copy
def with_rate_limit_retry
  yield
rescue Octokit::ClientError => error
  headers = error.response_headers
  raise unless [403, 429].include?(error.response_status) && headers["x-ratelimit-remaining"] == "0"

  reset = Integer(headers["x-ratelimit-reset"], exception: false)
  raise unless reset

  sleep [reset - Time.now.to_i + 1, 0].max
  yield
end

issues = with_rate_limit_retry { octokit.issues("github/docs", per_page: 2) }
```

For more information about primary and secondary rate limits, see [AUTOTITLE](/rest/using-the-rest-api/rate-limits-for-the-rest-api).

## Using the response

The `issue` method returns the issue itself. To access the HTTP status code and headers of the most recent response, use `octokit.last_response`.

```ruby copy
issue = octokit.issue("github/docs", 11901)
response = octokit.last_response

puts response.status
puts response.headers["x-ratelimit-remaining"]
puts issue.title
```

The `issues` method returns an array. If you enable automatic pagination, the array contains the issues from all pages fetched, while `last_response` refers to the last page fetched.

```ruby copy
issues = octokit.issues("github/docs", per_page: 100)
puts issues.length
puts issues.first.title unless issues.empty?
```

## Example script

This script checks whether a pull request changes any files in a directory named `data`. If it finds a match, it posts a comment on the pull request and prints the comment URL. Pull requests are also issues, so you can use `add_comment` to comment on the conversation.

Before running the script, set these environment variables.

* `TOKEN` is a token with permission to read the changed files and post a comment.
* `REPOSITORY` is the repository name in the format `OWNER/REPO`.
* `PULL_NUMBER` is the number of a pull request where you want to post a comment.

```ruby copy
require "octokit"

octokit = Octokit::Client.new(access_token: ENV.fetch("TOKEN"), auto_paginate: true)
repo = ENV.fetch("REPOSITORY")
pull_number = Integer(ENV.fetch("PULL_NUMBER"))

files = octokit.pull_request_files(repo, pull_number, per_page: 100)
if files.any? { |file| File.dirname(file.filename).split("/").include?("data") }
  comment = octokit.add_comment(repo, pull_number, "Please check the changes to the data files.")
  puts comment.html_url
end
```

> [!NOTE]
> The endpoint for listing pull request files returns a maximum of 3,000 files. See [AUTOTITLE](/rest/pulls/pulls#list-pull-requests-files).

## Next steps

To learn more about working with the {% data variables.product.company_short %} REST API and Octokit.rb, explore the following resources:

* To learn more about Octokit.rb see [the Octokit.rb documentation](https://github.com/octokit/octokit.rb/#readme).
* To find detailed information about {% data variables.product.company_short %}'s available REST API endpoints, including their request and response structures, see the [AUTOTITLE](/rest).
