import { describe, expect, it } from "vitest";
import {
  interpretarUserAgent,
  ipDoCliente,
  localAproximado,
  rotuloLocal,
} from "../sessoes";

describe("interpretarUserAgent", () => {
  it("Chrome no Windows", () => {
    const info = interpretarUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    );
    expect(info).toMatchObject({
      navegador: "Chrome",
      sistema: "Windows",
      tipo: "computador",
      rotulo: "Chrome no Windows",
    });
  });

  it("Safari no iPhone", () => {
    const info = interpretarUserAgent(
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"
    );
    expect(info).toMatchObject({
      navegador: "Safari",
      sistema: "iOS",
      tipo: "celular",
      rotulo: "Safari no iPhone",
    });
  });

  it("Chrome no Android (celular) e Edge no Windows", () => {
    expect(
      interpretarUserAgent(
        "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
      )
    ).toMatchObject({ navegador: "Chrome", sistema: "Android", tipo: "celular" });

    expect(
      interpretarUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0"
      ).navegador
    ).toBe("Edge");
  });

  it("sem user-agent não inventa aparelho", () => {
    expect(interpretarUserAgent("").rotulo).toBe("Aparelho desconhecido");
    expect(interpretarUserAgent(null).tipo).toBe("desconhecido");
  });
});

describe("ip e local aproximado", () => {
  it("lê IP e cidade dos cabeçalhos da Vercel", () => {
    const headers = new Headers({
      "x-real-ip": "187.10.20.30",
      "x-vercel-ip-city": "S%C3%A3o%20Paulo",
      "x-vercel-ip-country-region": "SP",
      "x-vercel-ip-country": "BR",
    });
    expect(ipDoCliente(headers)).toBe("187.10.20.30");
    expect(rotuloLocal(localAproximado(headers))).toBe("São Paulo · SP · BR");
  });

  it("sem cabeçalhos de geo, local é null", () => {
    const headers = new Headers({ "x-forwarded-for": "10.0.0.1, 10.0.0.2" });
    expect(ipDoCliente(headers)).toBe("10.0.0.1");
    expect(rotuloLocal(localAproximado(headers))).toBeNull();
  });
});
