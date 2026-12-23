import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { trpc } from "@/providers/trpc";
import { useAuth } from "@/hooks/useAuth";
import {
  ChevronLeft,
  ChevronRight,
  DollarSign,
  Banknote,
  CreditCard,
  CheckCircle,
  Loader2,
  Minus,
  Plus,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export function NewSale() {
  const navigate = useNavigate();
  useAuth();
  const [step, setStep] = useState(1);
  const [quantity, setQuantity] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<
    "cash_bs" | "cash_usd" | "point_of_sale" | null
  >(null);
  const [amountReceived, setAmountReceived] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [, setTotalUsd] = useState(0);

  const { data: products } = trpc.products.list.useQuery();
  const { data: exchangeData } = trpc.exchange.get.useQuery();

  const unitPrice = products?.[0]?.unitPriceUsd ?? 0.8;
  const rate = Number(exchangeData?.rate ?? 40);
  const total = quantity * unitPrice;
  const totalBs = total * rate;

  const createSession = trpc.sessions.create.useMutation({
    onSuccess: (data) => {
      setSessionId(data.sessionId);
      setTotalUsd(data.totalUsd);
      setStep(3);
      toast.success("Venta creada exitosamente");
    },
    onError: (err) => {
      toast.error(err.message);
    },
  });

  const handleQuickAdd = (amount: number) => {
    setQuantity((prev) => prev + amount);
  };

  const handleNumPad = (num: string) => {
    if (num === "C") {
      setQuantity(0);
    } else if (num === "DEL") {
      setQuantity((prev) => Math.floor(prev / 10));
    } else {
      setQuantity((prev) => prev * 10 + parseInt(num));
    }
  };

  const handleConfirmPayment = () => {
    if (!paymentMethod || quantity <= 0) return;
    createSession.mutate({
      quantity,
      paymentMethod,
      totalPaidUsd: total.toFixed(2),
      totalPaidBs: totalBs.toFixed(2),
    });
  };

  const getVuelto = () => {
    if (!amountReceived) return 0;
    const recibido = parseFloat(amountReceived);
    const totalAPagar =
      paymentMethod === "cash_bs" ? totalBs : total;
    return Math.max(0, recibido - totalAPagar);
  };

  return (
    <div className="mx-auto max-w-2xl">
      {/* Top Bar */}
      <div className="mb-6 flex items-center justify-between">
        <button
          onClick={() => {
            if (step > 1) setStep(step - 1);
            else navigate("/cashier");
          }}
          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-all hover:bg-white hover:shadow-sm"
        >
          <ChevronLeft className="h-4 w-4" />
          {step === 1 ? "Volver" : "Anterior"}
        </button>
        <span className="text-sm font-medium text-slate-500">
          Paso {step} de 3
        </span>
        <button
          onClick={() => navigate("/cashier")}
          className="text-sm text-slate-400 hover:text-slate-600"
        >
          Cancelar
        </button>
      </div>

      {/* Progress Bar */}
      <div className="mb-8 flex gap-2">
        {[1, 2, 3].map((s) => (
          <div
            key={s}
            className={`h-1.5 flex-1 rounded-full transition-all ${
              s <= step ? "bg-blue-500" : "bg-slate-200"
            }`}
          />
        ))}
      </div>

      {/* Step 1: Cantidad */}
      {step === 1 && (
        <div className="animate-in slide-in-from-right-4 duration-300">
          <h2 className="mb-6 text-center text-2xl font-bold text-slate-800">
            Cuantas birras?
          </h2>

          {/* Display */}
          <div className="mb-4 text-center">
            <div className="mb-2 font-mono text-5xl font-bold text-slate-800">
              {quantity}
            </div>
            <div className="text-sm text-slate-400">birras</div>
          </div>

          {/* Numeric input */}
          <div className="mb-4 flex items-center justify-center gap-3">
            <button
              onClick={() => setQuantity((prev) => Math.max(0, prev - 1))}
              className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-lg font-semibold text-slate-700 transition-all hover:bg-slate-200 active:scale-95"
            >
              <Minus className="h-5 w-5" />
            </button>
            <Input
              type="number"
              min={0}
              value={quantity}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                setQuantity(Number.isNaN(val) ? 0 : Math.max(0, val));
              }}
              className="h-14 w-40 text-center text-3xl font-bold font-mono"
            />
            <button
              onClick={() => setQuantity((prev) => prev + 1)}
              className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-lg font-semibold text-slate-700 transition-all hover:bg-slate-200 active:scale-95"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>

          {/* Quick buttons */}
          <div className="mb-6 flex justify-center gap-3">
            {[1, 6, 12, 24].map((n) => (
              <button
                key={n}
                onClick={() => handleQuickAdd(n)}
                className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-lg font-semibold text-slate-700 transition-all hover:bg-slate-200 active:scale-95"
              >
                +{n}
              </button>
            ))}
          </div>

          {/* Calculation */}
          <div className="mb-6 rounded-xl bg-blue-50 p-4 text-center">
            <p className="font-mono text-lg font-semibold text-blue-700">
              {quantity} birras x ${unitPrice.toFixed(2)} = ${total.toFixed(2)}
            </p>
            <p className="mt-1 text-sm text-blue-500">
              ~ Bs. {totalBs.toFixed(2)}
            </p>
          </div>

          {/* Numpad */}
          <div className="mx-auto mb-6 grid max-w-xs grid-cols-3 gap-2">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
              <button
                key={n}
                onClick={() => handleNumPad(n.toString())}
                className="flex h-14 items-center justify-center rounded-lg border border-slate-200 bg-white text-xl font-semibold text-slate-700 transition-all hover:bg-slate-50 active:scale-95"
              >
                {n}
              </button>
            ))}
            <button
              onClick={() => handleNumPad("C")}
              className="flex h-14 items-center justify-center rounded-lg border border-slate-200 bg-amber-50 text-lg font-semibold text-amber-600 transition-all hover:bg-amber-100 active:scale-95"
            >
              C
            </button>
            <button
              onClick={() => handleNumPad("0")}
              className="flex h-14 items-center justify-center rounded-lg border border-slate-200 bg-white text-xl font-semibold text-slate-700 transition-all hover:bg-slate-50 active:scale-95"
            >
              0
            </button>
            <button
              onClick={() => handleNumPad("DEL")}
              className="flex h-14 items-center justify-center rounded-lg border border-slate-200 bg-red-50 text-lg font-semibold text-red-500 transition-all hover:bg-red-100 active:scale-95"
            >
              {'\u2190'}
            </button>
          </div>

          <button
            onClick={() => quantity > 0 && setStep(2)}
            disabled={quantity <= 0}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-4 text-lg font-semibold text-white transition-all hover:bg-blue-700 disabled:opacity-40 active:scale-[0.98]"
          >
            Siguiente
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Step 2: Payment Method */}
      {step === 2 && (
        <div className="animate-in slide-in-from-right-4 duration-300">
          <h2 className="mb-4 text-center text-2xl font-bold text-slate-800">
            Metodo de Pago
          </h2>

          {/* Total */}
          <div className="mb-6 text-center">
            <p className="font-mono text-3xl font-bold text-slate-800">
              ${total.toFixed(2)}
            </p>
            <p className="text-sm text-slate-400">~ Bs. {totalBs.toFixed(2)}</p>
          </div>

          {/* Payment options */}
          <div className="mb-6 space-y-3">
            {[
              {
                id: "cash_bs" as const,
                label: "Efectivo Bs",
                desc: "Pago en bolivares",
                icon: Banknote,
                color: "text-blue-500",
              },
              {
                id: "cash_usd" as const,
                label: "Efectivo USD",
                desc: "Pago en dolares",
                icon: DollarSign,
                color: "text-emerald-500",
              },
              {
                id: "point_of_sale" as const,
                label: "Punto de Venta",
                desc: "Pago con tarjeta/debito",
                icon: CreditCard,
                color: "text-amber-500",
              },
            ].map((method) => (
              <button
                key={method.id}
                onClick={() => setPaymentMethod(method.id)}
                className={`flex w-full items-center gap-4 rounded-xl border-2 p-5 text-left transition-all ${
                  paymentMethod === method.id
                    ? "border-blue-500 bg-blue-50"
                    : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <method.icon className={`h-8 w-8 ${method.color}`} />
                <div>
                  <p className="font-semibold text-slate-800">{method.label}</p>
                  <p className="text-sm text-slate-500">{method.desc}</p>
                </div>
                {paymentMethod === method.id && (
                  <CheckCircle className="ml-auto h-6 w-6 text-blue-500" />
                )}
              </button>
            ))}
          </div>

          {/* Amount received (for cash methods) */}
          {paymentMethod && paymentMethod !== "point_of_sale" && (
            <div className="mb-6">
              <label className="mb-2 block text-sm font-medium text-slate-600">
                Monto recibido ({paymentMethod === "cash_bs" ? "Bs" : "USD"})
              </label>
              <input
                type="number"
                value={amountReceived}
                onChange={(e) => setAmountReceived(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-center font-mono text-3xl font-bold text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
              {getVuelto() > 0 && (
                <p className="mt-2 text-center text-sm font-medium text-emerald-600">
                  Vuelto: ${getVuelto().toFixed(2)}
                </p>
              )}
            </div>
          )}

          <button
            onClick={handleConfirmPayment}
            disabled={!paymentMethod || createSession.isPending}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-4 text-lg font-semibold text-white transition-all hover:bg-emerald-600 disabled:opacity-40 active:scale-[0.98]"
          >
            {createSession.isPending ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <>
                <CheckCircle className="h-5 w-5" />
                Confirmar Pago
              </>
            )}
          </button>
        </div>
      )}

      {/* Step 3: QR Result */}
      {step === 3 && sessionId && (
        <div className="animate-in fade-in zoom-in-95 duration-400">
          <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
            <p className="text-lg font-semibold text-emerald-800">
              Venta exitosa
            </p>
            <p className="font-mono text-2xl font-bold text-emerald-700">
              +{quantity} birras
            </p>
            <p className="text-sm text-emerald-600">
              Total: ${total.toFixed(2)}
            </p>
          </div>

          {/* QR Code */}
          <div className="mb-6 flex flex-col items-center">
            <p className="mb-4 text-center text-lg font-semibold text-slate-800">
              Escanea o fotografia este QR
            </p>
            <QRCodeDisplay sessionId={sessionId} />
            <p className="mt-3 font-mono text-sm font-semibold text-slate-600">
              {sessionId}
            </p>
          </div>

          <button
            onClick={() => navigate("/cashier")}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-4 text-lg font-semibold text-white transition-all hover:bg-emerald-600 active:scale-[0.98]"
          >
            <CheckCircle className="h-5 w-5" />
            Volver a caja
          </button>
        </div>
      )}
    </div>
  );
}

// QR Code Component
function QRCodeDisplay({ sessionId }: { sessionId: string }) {
  const [qrUrl, setQrUrl] = useState("");

  useEffect(() => {
    import("qrcode").then((QRCode) => {
      QRCode.toDataURL(`https://tubirra.ve/s/${sessionId}`, {
        width: 280,
        margin: 2,
        color: { dark: "#0f172a", light: "#ffffff" },
      }).then((url: string) => setQrUrl(url));
    });
  }, [sessionId]);

  return (
    <div className="rounded-xl bg-white p-4 shadow-lg">
      {qrUrl ? (
        <img src={qrUrl} alt="QR Code" className="h-[280px] w-[280px]" />
      ) : (
        <div className="flex h-[280px] w-[280px] items-center justify-center bg-slate-100">
          <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
        </div>
      )}
    </div>
  );
}
