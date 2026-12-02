/**
 * DECISÃO DO DONO (02/12/2026): a prospecção NÃO oferece a saída ("responda PARAR").
 * Este arquivo roda com a constante REAL (sem mock) e trava os dois lados:
 * - o oferecimento está desligado e o envio da 2ª mensagem sai com o corpo intacto,
 *   sem tocar no ledger nem auditar `prospecting.exit_offered`;
 * - a DETECÇÃO do pedido de parar segue inteira (quem responde PARAR é bloqueado).
 * A 1ª mensagem (worker) é coberta em tests/unit/prospecting-worker.test.ts.
 */
import { describe, expect, it, vi } from "vitest";

import type { ChannelSendResult } from "@/lib/agent-engine/channel-adapter";
import { audit } from "@/lib/audit";
import { ehPedidoDeOptOut } from "@/lib/opt-out/deteccao";
import { OFERECE_SAIDA_NA_PROSPECCAO } from "@/lib/prospecting/rodape-de-saida";
import { enviarComSaidaConfiguravel } from "@/lib/prospecting/saida-configuravel";

vi.mock("@/lib/audit", () => ({ audit: vi.fn() }));

describe("prospecção sem oferecer a saída", () => {
  it("o oferecimento está desligado nesta instalação", () => {
    expect(OFERECE_SAIDA_NA_PROSPECCAO).toBe(false);
  });

  it("a 2ª mensagem sai com o corpo intacto: sem PARAR, sem ledger, sem audit", async () => {
    const query = vi.fn(async () => ({
      rows: [{ candidato_id: "c", campanha_id: "k", leva_a_saida: true, numero_da_mensagem: 2 }],
    }));
    const enviado: ChannelSendResult = { kind: "sent", idempotencyKey: "k", messageId: "m" };
    const enviar = vi.fn(async (_corpo: string) => enviado);
    const r = await enviarComSaidaConfiguravel(
      {
        db: { query } as never,
        organizationId: "org-a",
        conversationId: "conv-1",
        via: "inbound_turn",
        mensagem: { jobId: "j", seq: 1 },
        avisar: vi.fn(),
      },
      "Oi, tudo bem?",
      enviar,
    );
    expect(r).toBe(enviado);
    expect(enviar).toHaveBeenCalledWith("Oi, tudo bem?");
    expect(query).not.toHaveBeenCalled();
    expect(vi.mocked(audit)).not.toHaveBeenCalled();
  });

  it("a DETECÇÃO continua: quem responde PARAR é reconhecido", () => {
    expect(ehPedidoDeOptOut("PARAR")).toBe(true);
  });
});
