import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { login, reinviteUser } from "./api";
import { apiClient } from "./axios";

const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;

function httpError(status: number, data: unknown) {
  return new AxiosError("Request failed", "ERR_BAD_REQUEST", config, null, {
    status,
    statusText: "",
    headers: {},
    config,
    data,
  });
}

afterEach(() => vi.restoreAllMocks());

describe("login", () => {
  it("returns the session when the API accepts the password", async () => {
    vi.spyOn(apiClient, "post").mockResolvedValue({ data: { accessToken: "t", user: { id: "u1" } } });
    await expect(login("a@b.c", "secret")).resolves.toEqual({ accessToken: "t", user: { id: "u1" } });
  });

  it.each([
    [httpError(401, { message: "Invalid credentials" }), "登入失敗，請確認帳號密碼"],
    [httpError(403, { code: "ACCOUNT_DISABLED" }), "這個帳號已停用，如需恢復請聯絡管理者"],
    [httpError(403, { code: "ACCOUNT_INVITED" }), "這個帳號還沒完成邀請，請用邀請信中的連結設定密碼"],
    [new AxiosError("Network Error", "ERR_NETWORK", config), "無法連線，請稍後再試"],
  ])("explains why signing in failed (%#)", async (error, message) => {
    vi.spyOn(apiClient, "post").mockRejectedValue(error);
    await expect(login("a@b.c", "secret")).rejects.toThrow(message);
  });
});

describe("reinviteUser", () => {
  it("posts an empty JSON object, which the API's strict JSON parser accepts", async () => {
    const post = vi.spyOn(apiClient, "post").mockResolvedValue({ data: { emailed: true } });
    await reinviteUser("token", "user-1");
    expect(post).toHaveBeenCalledWith(expect.stringMatching(/\/users\/user-1\/invite$/), {}, expect.anything());
  });
});
