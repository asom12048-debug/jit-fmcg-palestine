variable "NPM_REGISTRY" {
  default = "https://registry.npmjs.org/"
}

group "default" {
  targets = ["app"]
}

target "app" {
  context    = "."
  dockerfile = "Dockerfile"
  tags       = ["jit-fmcg-palestine:latest"]
  args = {
    NPM_REGISTRY = NPM_REGISTRY
  }
  cache-from = ["type=local,src=.buildx-cache"]
  cache-to   = ["type=local,dest=.buildx-cache-new,mode=max"]
}
