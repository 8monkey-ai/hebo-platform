import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";

// oxlint-disable-next-line no-unassigned-import -- loads the model specs that define the Bedrock Mantle route
import "@hebo-ai/gateway/models/openai";

import { createProvider } from "./provider";

describe("createProvider", () => {
  describe("bedrock", () => {
    it("returns a provider when region is missing (uses default)", () => {
      const provider = createProvider("bedrock", {
        authMode: "iam-role",
        bedrockRoleArn: "arn:aws:iam::123:role/test",
        region: "",
      });
      expect(provider).toBeDefined();
    });

    it("returns a provider when IAM role ARN is missing", () => {
      const provider = createProvider("bedrock", {
        authMode: "iam-role",
        bedrockRoleArn: "",
        region: "us-east-1",
      });
      expect(provider).toBeDefined();
    });

    it("returns a provider for valid IAM role config", () => {
      const provider = createProvider("bedrock", {
        authMode: "iam-role",
        bedrockRoleArn: "arn:aws:iam::123456789012:role/test-role",
        region: "us-east-1",
      });
      expect(provider).toBeDefined();
    });

    it("returns a provider when static credentials are incomplete", () => {
      const provider = createProvider("bedrock", {
        authMode: "access-key",
        accessKeyId: "AKIA1234",
        secretAccessKey: "",
        region: "us-east-1",
      });
      expect(provider).toBeDefined();
    });

    it("returns a provider for valid access-key credentials", () => {
      const provider = createProvider("bedrock", {
        authMode: "access-key",
        accessKeyId: "AKIA1234567890ABCDEF",
        secretAccessKey: "secretkey123",
        region: "us-east-1",
      });
      expect(provider).toBeDefined();
    });

    it("returns a provider when authMode is missing (fallback)", () => {
      const provider = createProvider("bedrock", {
        bedrockRoleArn: "arn:aws:iam::123456789012:role/test-role",
        region: "us-east-1",
      });
      expect(provider).toBeDefined();
    });

    it("serves GPT-5.x from mantle, Claude from invoke and everything else from converse with an IAM role", () => {
      const provider = createProvider("bedrock", {
        authMode: "iam-role",
        bedrockRoleArn: "arn:aws:iam::123456789012:role/test-role",
        region: "us-east-1",
      });
      expect(provider.languageModel("openai/gpt-5.6-sol").provider).toBe(
        "bedrock-mantle.responses",
      );
      expect(provider.languageModel("anthropic/claude-opus-5").provider).toBe(
        "bedrock.anthropic.messages",
      );
      expect(provider.languageModel("google/gemma-3-27b-it").provider).toBe("amazon-bedrock");
    });

    it("serves GPT-5.x from mantle with access-key credentials", () => {
      const provider = createProvider("bedrock", {
        authMode: "access-key",
        accessKeyId: "AKIA1234567890ABCDEF",
        secretAccessKey: "secretkey123",
        region: "us-east-1",
      });
      expect(provider.languageModel("openai/gpt-5.5").provider).toBe("bedrock-mantle.responses");
    });

    it("returns a provider when authMode is invalid (fallback)", () => {
      const provider = createProvider("bedrock", {
        authMode: "api-key",
        apiKey: "test-key-123",
        region: "us-east-1",
      });
      expect(provider).toBeDefined();
    });
  });

  describe("vertex", () => {
    it("initializes before platform federation credentials are configured", () => {
      expect(createProvider("vertex", { authMode: "identity-federation" })).toBeDefined();
    });

    it("returns a provider when authMode is invalid (fallback)", () => {
      const provider = createProvider("vertex", {
        authMode: "api-key",
        apiKey: "test-key-123",
        location: "us-central1",
        project: "my-project",
      });
      expect(provider).toBeDefined();
    });

    it("returns a provider when location is missing (uses default)", () => {
      const provider = createProvider("vertex", {
        authMode: "identity-federation",
        serviceAccountEmail: "sa@proj.iam.gserviceaccount.com",
        audience: "aud",
        location: "",
        project: "proj",
      });
      expect(provider).toBeDefined();
    });

    it("returns a provider for valid identity-federation config", () => {
      const provider = createProvider("vertex", {
        authMode: "identity-federation",
        serviceAccountEmail: "sa@proj.iam.gserviceaccount.com",
        audience:
          "//iam.googleapis.com/projects/123/locations/global/workloadIdentityPools/pool/providers/aws",
        location: "us-central1",
        project: "my-project",
      });
      expect(provider).toBeDefined();
    });

    it("returns a provider when service account credentials are missing", () => {
      expect(
        createProvider("vertex", {
          authMode: "service-account",
          clientEmail: "",
          privateKey: "key",
          location: "us-central1",
          project: "proj",
        }),
      ).toBeDefined();
      expect(
        createProvider("vertex", {
          authMode: "service-account",
          clientEmail: "sa@test.iam.gserviceaccount.com",
          privateKey: "",
          location: "us-central1",
          project: "proj",
        }),
      ).toBeDefined();
    });

    it("returns a provider for valid service account config", () => {
      const provider = createProvider("vertex", {
        authMode: "service-account",
        clientEmail: "sa@test.iam.gserviceaccount.com",
        privateKey: "-----BEGIN RSA PRIVATE KEY-----\ntest\n-----END RSA PRIVATE KEY-----\n",
        location: "us-central1",
        project: "my-project",
      });
      expect(provider).toBeDefined();
    });

    it("returns a provider when authMode is missing (fallback)", () => {
      const provider = createProvider("vertex", {
        serviceAccountEmail: "sa@proj.iam.gserviceaccount.com",
        audience:
          "//iam.googleapis.com/projects/123/locations/global/workloadIdentityPools/pool/providers/aws",
        location: "us-central1",
        project: "my-project",
      });
      expect(provider).toBeDefined();
    });
  });

  describe("azure", () => {
    afterEach(() => {
      mock.restore();
    });

    it("returns a provider when apiKey is missing", () => {
      const provider = createProvider("azure", {
        authMode: "resource-api-key",
        apiKey: "",
        resourceName: "my-resource",
      });
      expect(provider).toBeDefined();
    });

    it("returns a provider when resourceName is missing", () => {
      const provider = createProvider("azure", {
        authMode: "resource-api-key",
        apiKey: "key123",
        resourceName: "",
      });
      expect(provider).toBeDefined();
    });

    it("returns a provider for valid Azure config", () => {
      const provider = createProvider("azure", {
        authMode: "resource-api-key",
        apiKey: "key123",
        resourceName: "my-resource",
      });
      expect(provider).toBeDefined();
    });

    it("removes the canonical namespace from Azure deployment IDs", () => {
      const provider = createProvider("azure", {
        authMode: "resource-api-key",
        apiKey: "key123",
        resourceName: "my-resource",
      });
      expect(provider.languageModel("openai/gpt-5.6-luna").modelId).toBe("gpt-5.6-luna");
    });

    it("sends transcriptions to the deployment URL and responses to the v1 URL", async () => {
      const fetchSpy = spyOn(globalThis, "fetch").mockRejectedValue(new Error("stubbed fetch"));
      const provider = createProvider("azure", {
        authMode: "resource-api-key",
        apiKey: "k",
        resourceName: "test-res",
      });

      await provider.transcriptionModel!("openai/gpt-transcribe")
        .doGenerate({ audio: new Uint8Array([0]), mediaType: "audio/wav" })
        .then(undefined, () => {});
      await provider
        .languageModel("openai/gpt-6-luna")
        .doGenerate({ prompt: [{ role: "user", content: [{ type: "text", text: "hi" }] }] })
        .then(undefined, () => {});

      expect(fetchSpy.mock.calls.map(([url]) => url)).toEqual([
        "https://test-res.openai.azure.com/openai/deployments/gpt-transcribe/audio/transcriptions?api-version=2025-04-01-preview",
        "https://test-res.openai.azure.com/openai/v1/responses?api-version=v1",
      ]);
    });
  });

  describe("api key providers", () => {
    for (const slug of ["anthropic", "openai", "groq", "voyage"] as const) {
      it(`returns a provider for ${slug} when apiKey is missing`, () => {
        expect(createProvider(slug, { authMode: "api-key", apiKey: "" })).toBeDefined();
      });

      it(`returns a provider for ${slug} with valid apiKey`, () => {
        const provider = createProvider(slug, { authMode: "api-key", apiKey: "test-key-123" });
        expect(provider).toBeDefined();
      });
    }
  });
});
