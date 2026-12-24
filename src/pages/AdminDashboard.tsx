import { QrPdfButton } from "@/components/QrPdfButton";
import { CuentasCards } from "@/components/CuentasCards";
import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router";
import { trpc } from "@/providers/trpc";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import {
  RefreshCw,
  TrendingUp,
  DollarSign,
  Banknote,
  Radio,
  QrCode,
  Loader2,
  Save,
  Plus,
} from "lucide-react";

const tabMap: Record<string, string> = {
  "/admin": "dashboard",
  "/admin/prices": "prices",
  "/admin/users": "users",
  "/admin/sessions": "sessions",
  "/admin/test-qr": "testqr",
  "/admin/reports": "reports",
};

const tabRoutes: Record<string, string> = {
  dashboard: "/admin",
  prices: "/admin/prices",
  users: "/admin/users",
  sessions: "/admin/sessions",
  testqr: "/admin/test-qr",
  reports: "/admin/reports",
};

export function AdminDashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const activeTab = tabMap[location.pathname] || "dashboard";

  const { data: adminData } = trpc.dashboard.admin.useQuery();
  const { data: dailyData } = trpc.dashboard.daily.useQuery();
  const { data: products, refetch: refetchProducts } =
    trpc.products.list.useQuery();
  const { data: activeSessions } = trpc.sessions.listActive.useQuery();
  const { data: users, refetch: refetchUsers } = trpc.auth.list.useQuery();
  const { data: exchangeData, refetch: refetchExchange } =
    trpc.exchange.get.useQuery();

  const syncExchange = trpc.exchange.sync.useMutation({
    onSuccess: () => {
      toast.success("Tasa BCV sincronizada");
      refetchExchange();
    },
    onError: (err) => toast.error(err.message),
  });

  const updateExchange = trpc.exchange.update.useMutation({
    onSuccess: () => {
      toast.success("Tasa guardada");
      refetchExchange();
      setManualRate("");
    },
    onError: (err) => toast.error(err.message),
  });

  const updateProduct = trpc.products.update.useMutation({
    onSuccess: () => {
      toast.success("Precio actualizado");
      refetchProducts();
    },
  });

  const createTestSession = trpc.sessions.createTest.useMutation({
    onSuccess: (data) => {
      toast.success("Sesión de prueba creada");
      setTestSessionId(data.sessionId);
    },
  });

  const createUser = trpc.auth.createUser.useMutation({
    onSuccess: () => {
      toast.success("Usuario creado");
      refetchUsers();
      setNewUser({ name: "", email: "", password: "", role: "cashier" });
    },
    onError: (err) => toast.error(err.message),
  });

  const updateUser = trpc.auth.updateUser.useMutation({
    onSuccess: () => {
      toast.success("Usuario actualizado");
      refetchUsers();
    },
  });

  const [testQty, setTestQty] = useState(6);
  const [testSessionId, setTestSessionId] = useState<string | null>(null);
  const [qrUrl, setQrUrl] = useState("");
  const [manualRate, setManualRate] = useState("");
  const [newUser, setNewUser] = useState({
    name: "",
    email: "",
    password: "",
    role: "cashier" as "cashier" | "bartender" | "super_admin",
  });

  useEffect(() => {
    if (!testSessionId) {
      setQrUrl("");
      return;
    }
    let active = true;
    import("qrcode").then((QRCode) => {
      QRCode.toDataURL(`https://tubirra.ve/s/${testSessionId}`, {
        width: 320,
        margin: 2,
        color: { dark: "#0f172a", light: "#ffffff" },
      }).then((url: string) => {
        if (active) setQrUrl(url);
      });
    });
    return () => { active = false; };
  }, [testSessionId]);

  const birrasEnManos =
    (adminData?.totalBirrasVendidas || 0) -
    (adminData?.totalBirrasDespachadas || 0);

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <QrPdfButton className="w-full justify-center sm:w-auto" />
        <button onClick={() => navigate("/cashier/charge")} className="w-full rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow hover:bg-emerald-700 sm:w-auto">Cargar QR en caja</button>
      </div>
      <CuentasCards />
      <Tabs
        value={activeTab}
        onValueChange={(v) => navigate(tabRoutes[v])}
        className="w-full"
      >
        <TabsList className="mb-6 grid h-auto w-full grid-cols-3 gap-1 md:grid-cols-6">
          <TabsTrigger value="dashboard" className="px-1 text-xs sm:text-sm">Dashboard</TabsTrigger>
          <TabsTrigger value="prices" className="px-1 text-xs sm:text-sm">Precios</TabsTrigger>
          <TabsTrigger value="sessions" className="px-1 text-xs sm:text-sm">Sesiones</TabsTrigger>
          <TabsTrigger value="testqr" className="px-1 text-xs sm:text-sm">QR Prueba</TabsTrigger>
          <TabsTrigger value="users" className="px-1 text-xs sm:text-sm">Usuarios</TabsTrigger>
          <TabsTrigger value="reports" className="px-1 text-xs sm:text-sm">Reportes</TabsTrigger>
        </TabsList>

        {/* DASHBOARD TAB */}
        <TabsContent value="dashboard" className="space-y-6">
          {/* KPIs */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <KpiCard
              label="Birras Vendidas Hoy"
              value={adminData?.birrasHoy || 0}
              icon={TrendingUp}
              color="text-emerald-500"
            />
            <KpiCard
              label="En Manos de Clientes"
              value={birrasEnManos}
              icon={Radio}
              color="text-blue-500"
            />
            <KpiCard
              label="Ingresos USD"
              value={`$${adminData?.totalIngresosUsd || "0.00"}`}
              icon={DollarSign}
              color="text-slate-800"
            />
            <KpiCard
              label="Ingresos Bs"
              value={`Bs. ${adminData?.totalIngresosBs || "0.00"}`}
              icon={Banknote}
              color="text-slate-800"
            />
          </div>

          {/* Chart */}
          <Card>
            <CardHeader>
              <CardTitle>Ventas vs Despachos (Últimos 7 días)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyData || []}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="ventas" fill="#3b82f6" name="Ventas" />
                    <Bar dataKey="despachos" fill="#10b981" name="Despachos" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Recent Transactions */}
          <Card>
            <CardHeader>
              <CardTitle>Transacciones Recientes</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>Sesión</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Cant.</TableHead>
                    <TableHead>Hora</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(adminData?.recentTransactions || []).map((tx: any) => (
                    <TableRow key={tx.id}>
                      <TableCell>#{tx.id}</TableCell>
                      <TableCell className="font-mono text-xs">
                        {tx.sessionId}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            tx.type === "purchase"
                              ? "default"
                              : tx.type === "dispatch"
                                ? "secondary"
                                : "outline"
                          }
                        >
                          {tx.type === "purchase"
                            ? "Compra"
                            : tx.type === "dispatch"
                              ? "Despacho"
                              : "Recarga"}
                        </Badge>
                      </TableCell>
                      <TableCell>{tx.quantity}</TableCell>
                      <TableCell className="text-slate-400">
                        {tx.createdAt
                          ? new Date(tx.createdAt).toLocaleTimeString("es-VE", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "-"}
                      </TableCell>
                    </TableRow>
                  ))}
                  {(!adminData?.recentTransactions ||
                    adminData.recentTransactions.length === 0) && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-slate-400">
                        Sin transacciones
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* PRICES TAB */}
        <TabsContent value="prices" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-xl font-bold">Precios</h2>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-slate-500">
                BCV: Bs. {exchangeData?.rate || "40.00"}/USD
              </span>
              <Input
                type="number"
                step="0.01"
                placeholder="Tasa manual"
                value={manualRate}
                onChange={(e) => setManualRate(e.target.value)}
                className="h-8 w-28 text-sm sm:w-32"
              />
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const r = parseFloat(manualRate);
                  if (!r || r <= 0) return toast.error("Tasa inválida");
                  updateExchange.mutate({ rate: r });
                }}
                disabled={updateExchange.isPending}
              >
                {updateExchange.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Guardar
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => syncExchange.mutate()}
                disabled={syncExchange.isPending}
              >
                {syncExchange.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                Sincronizar BCV
              </Button>
            </div>
          </div>
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Precio USD</TableHead>
                    <TableHead>Precio Bs</TableHead>
                    <TableHead>Acción</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(products || []).map((p: any) => (
                    <ProductRow
                      key={p.id}
                      product={p}
                      onUpdate={(data) =>
                        updateProduct.mutate({ id: p.id, ...data })
                      }
                    />
                  ))}
                  {(!products || products.length === 0) && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-slate-400">
                        Sin productos
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* SESSIONS TAB */}
        <TabsContent value="sessions" className="space-y-4">
          <h2 className="text-xl font-bold">Sesiones Activas</h2>
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Restante</TableHead>
                    <TableHead>Método</TableHead>
                    <TableHead>Creado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(activeSessions || []).map((s: any) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-mono text-xs">{s.id}</TableCell>
                      <TableCell>{s.customerName || "-"}</TableCell>
                      <TableCell>{s.totalBirras}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            s.remainingBirras > 0 ? "default" : "destructive"
                          }
                        >
                          {s.remainingBirras}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">{s.paymentMethod}</TableCell>
                      <TableCell className="text-xs text-slate-400">
                        {s.createdAt
                          ? new Date(s.createdAt).toLocaleString("es-VE")
                          : "-"}
                      </TableCell>
                    </TableRow>
                  ))}
                  {(!activeSessions || activeSessions.length === 0) && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-slate-400">
                        Sin sesiones activas
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TEST QR TAB */}
        <TabsContent value="testqr" className="space-y-4">
          <h2 className="text-xl font-bold">Generador de QR de Prueba</h2>
          <Card>
            <CardContent className="space-y-4 pt-6">
              <div className="flex flex-col items-stretch gap-4 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label className="mb-1 block text-sm font-medium">Cantidad de birras</label>
                  <Input
                    type="number"
                    min={1}
                    max={50}
                    value={testQty}
                    onChange={(e) => setTestQty(Number(e.target.value))}
                  />
                </div>
                <Button
                  onClick={() => createTestSession.mutate({ quantity: testQty })}
                  disabled={createTestSession.isPending}
                  className="w-full sm:w-auto"
                >
                  {createTestSession.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <QrCode className="h-4 w-4" />
                  )}
                  Generar QR
                </Button>
              </div>

              {testSessionId && (
                <div key={testSessionId} className="flex flex-col items-center gap-3 rounded-xl bg-slate-50 p-6">
                  <p className="font-mono text-sm font-semibold">{testSessionId}</p>
                  {qrUrl ? (
                    <img src={qrUrl} alt="QR" className="h-auto w-full max-w-[280px] rounded-lg" />
                  ) : (
                    <div className="flex aspect-square w-full max-w-[280px] items-center justify-center">
                      <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
                    </div>
                  )}
                  <p className="text-xs text-slate-500">
                    Escanea con el módulo de barra para probar
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* USERS TAB */}
        <TabsContent value="users" className="space-y-4">
          <h2 className="text-xl font-bold">Usuarios</h2>
          <Card>
            <CardContent className="space-y-4 pt-6">
              {/* Create user form */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <Input
                  placeholder="Nombre"
                  value={newUser.name}
                  onChange={(e) =>
                    setNewUser((u) => ({ ...u, name: e.target.value }))
                  }
                />
                <Input
                  placeholder="Email"
                  value={newUser.email}
                  onChange={(e) =>
                    setNewUser((u) => ({ ...u, email: e.target.value }))
                  }
                />
                <Input
                  placeholder="Contraseña"
                  type="password"
                  value={newUser.password}
                  onChange={(e) =>
                    setNewUser((u) => ({ ...u, password: e.target.value }))
                  }
                />
                <select
                  className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                  value={newUser.role}
                  onChange={(e) =>
                    setNewUser((u) => ({
                      ...u,
                      role: e.target.value as "cashier" | "bartender" | "super_admin",
                    }))
                  }
                >
                  <option value="cashier">Cajera</option>
                  <option value="bartender">Bartender</option>
                  <option value="super_admin">Admin</option>
                </select>
                <Button
                  onClick={() => createUser.mutate(newUser)}
                  disabled={createUser.isPending}
                >
                  {createUser.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  Crear
                </Button>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Rol</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(users || []).map((u: any) => (
                    <TableRow key={u.id}>
                      <TableCell>{u.name}</TableCell>
                      <TableCell>{u.email}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{u.role}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={u.isActive === 1 ? "default" : "destructive"}
                        >
                          {u.isActive === 1 ? "Activo" : "Inactivo"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              updateUser.mutate({
                                id: u.id,
                                role:
                                  u.role === "cashier"
                                    ? "bartender"
                                    : u.role === "bartender"
                                      ? "super_admin"
                                      : "cashier",
                              })
                            }
                          >
                            Cambiar rol
                          </Button>
                          <Button
                            size="sm"
                            variant={u.isActive === 1 ? "destructive" : "default"}
                            onClick={() =>
                              updateUser.mutate({
                                id: u.id,
                                isActive: u.isActive === 1 ? 0 : 1,
                              })
                            }
                          >
                            {u.isActive === 1 ? "Desactivar" : "Activar"}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {(!users || users.length === 0) && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-slate-400">
                        Sin usuarios
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* REPORTS TAB */}
        <TabsContent value="reports" className="space-y-4">
          <h2 className="text-xl font-bold">Reportes</h2>
          <Card>
            <CardHeader>
              <CardTitle>Ventas vs Despachos (Últimos 7 días)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyData || []}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="ventas" fill="#3b82f6" name="Ventas" />
                    <Bar dataKey="despachos" fill="#10b981" name="Despachos" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function KpiCard({
  label,
  value,
  icon: Icon,
  color,
}: {
  label: string;
  value: string | number;
  icon: React.ElementType;
  color: string;
}) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">{label}</span>
          <Icon className={`h-4 w-4 ${color}`} />
        </div>
        <p className={`mt-1 text-xl font-bold tabular-nums sm:text-2xl ${color}`}>{value}</p>
      </CardContent>
    </Card>
  );
}

function ProductRow({
  product,
  onUpdate,
}: {
  product: any;
  onUpdate: (data: { unitPriceUsd?: string; unitPriceBs?: string }) => void;
}) {
  const [usd, setUsd] = useState(product.unitPriceUsd);
  const [bs, setBs] = useState(product.unitPriceBs);

  return (
    <TableRow>
      <TableCell className="font-medium">{product.name}</TableCell>
      <TableCell>
        <Input
          type="number"
          step="0.01"
          value={usd}
          onChange={(e) => setUsd(e.target.value)}
          className="w-24 sm:w-32"
        />
      </TableCell>
      <TableCell>
        <Input
          type="number"
          step="0.01"
          value={bs}
          onChange={(e) => setBs(e.target.value)}
          className="w-24 sm:w-32"
        />
      </TableCell>
      <TableCell>
        <Button size="sm" variant="outline" onClick={() => onUpdate({ unitPriceUsd: usd, unitPriceBs: bs })}>
          <Save className="h-4 w-4" />
        </Button>
      </TableCell>
    </TableRow>
  );
}
