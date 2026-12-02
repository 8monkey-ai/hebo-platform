// oxlint-disable-next-line triple-slash-reference
/// <reference path="../../.sst/platform/config.d.ts" />

import heboCluster from "./cluster";
import heboDatabase, { createMigrator } from "./db";
import { disableInitProcess } from "./ecs";
import { authSecrets, isProduction, greptimeHost, normalizedStage } from "./env";

const authDomain = isProduction ? "auth.hebo.ai" : `auth.${normalizedStage}.hebo.ai`;
const authPort = "8523";

const heboAuth = new sst.aws.Service("HeboAuth", {
  cluster: heboCluster,
  architecture: "arm64",
  cpu: isProduction ? "1 vCPU" : "0.25 vCPU",
  memory: isProduction ? "2 GB" : "0.5 GB",
  link: [heboDatabase, ...authSecrets, greptimeHost],
  image: {
    context: ".",
    dockerfile: "infra/docker/Dockerfile",
    tags: [authDomain],
    args: { NODE_ENV: isProduction ? "production" : "development" },
  },
  environment: {
    POSTGRES_AUTH_SCHEMA: "auth", // Hebo Cloud predates the `hebo_auth` default
    HEBO_MODE: "auth",
    BASE_URL: `https://${authDomain}`,
    NODE_EXTRA_CA_CERTS: "/etc/ssl/certs/rds-bundle.pem",
    PORT: authPort,
  },
  loadBalancer: {
    domain: authDomain,
    rules: [
      { listen: "80/http", redirect: "443/https" },
      { listen: "443/https", forward: `${authPort}/http` },
    ],
  },
  transform: {
    taskDefinition: disableInitProcess,
    listener: (args) => {
      if (args.protocol === "HTTPS") {
        args.sslPolicy = "ELBSecurityPolicy-TLS13-1-2-Res-PQ-2025-09";
      }
    },
  },
  scaling: {
    min: isProduction ? 2 : 1,
    max: isProduction ? 4 : 1,
  },
  capacity: isProduction ? undefined : "spot",
  wait: isProduction,
});

createMigrator("auth");

export default heboAuth;
