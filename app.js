require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const usersRoutes = require("./src/routes/usersRoutes");
const compagnieRoutes = require("./src/routes/compagnieRoutes");
const colisRoutes = require("./src/routes/colisRoutes");
const avisRoutes = require("./src/routes/avisRoutes");
const busRoutes = require("./src/routes/busRoutes");
const trajetModeleRoutes = require("./src/routes/trajetModeleRoutes");
const trajetPlanningRoutes = require("./src/routes/trajetPlanningRoutes");
const trajetExceptionRoutes = require("./src/routes/trajetExceptionRoutes");
const trajetRegleRoutes = require("./src/routes/trajetRegleRoutes");
const trajetRoutes = require("./src/routes/trajetRoutes");
const trajetReelRoutes = require("./src/routes/trajetReelRoutes");
const reservationRoutes = require("./src/routes/reservationRoutes");
const billetRoutes = require("./src/routes/billetRoutes");
const passagerRoutes = require("./src/routes/passagerRoutes");
const villeRoutes = require("./src/routes/villeRoutes");
const routeDiscoveryRoutes = require("./src/routes/routeDiscoveryRoutes");
const historiqueRechercheRoutes = require("./src/routes/historiqueRechercheRoutes");
const paymentsRoutes = require("./src/routes/paymentsRoutes");
const refundsRoutes = require("./src/routes/refundsRoutes");
const payoutsRoutes = require("./src/routes/payoutsRoutes");
const walletRoutes = require("./src/routes/walletRoutes");
const companyWalletRoutes = require("./src/routes/companyWalletRoutes");
const transactionsRoutes = require("./src/routes/transactionsRoutes");
const adminCommissionsRoutes = require("./src/routes/adminCommissionsRoutes");
const adminRefundPoliciesRoutes = require("./src/routes/adminRefundPoliciesRoutes");
const adminReportsRoutes = require("./src/routes/adminReportsRoutes");
const internalFinanceRoutes = require("./src/routes/internalFinanceRoutes");
const invoicesRoutes = require("./src/routes/invoicesRoutes");
const accountRoutes = require("./src/routes/accountRoutes");
const operationsRoutes = require("./src/routes/operationsRoutes");
const { startTrajetsGenerationCron } = require("./src/jobs/trajetGenerationCron");

const app = express();

app.use(cors());
app.use(express.json());
app.use('/billets', express.static(path.join(__dirname, 'public/billets')));
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

app.get("/", (req, res) => {
  res.send("API OK");
});

app.use("/api/users", usersRoutes);
app.use("/api/compagnies", compagnieRoutes);
app.use("/api/colis", colisRoutes);
app.use("/api/avis", avisRoutes);
app.use("/api/buses", busRoutes);
app.use("/api/trajet-modeles", trajetModeleRoutes);
app.use("/api/trajet-plannings", trajetPlanningRoutes);
app.use("/api/trajet-exceptions", trajetExceptionRoutes);
app.use("/api/trajet-regles", trajetRegleRoutes);
app.use("/api/trajets-inteligents", trajetRoutes);
app.use("/api/trajets", trajetReelRoutes);
app.use("/api/reservations", reservationRoutes);
app.use("/api/billets", billetRoutes);
app.use("/api/passagers", passagerRoutes);
app.use("/api/villes", villeRoutes);
app.use("/api/routes", routeDiscoveryRoutes);
app.use("/api/historique-recherches", historiqueRechercheRoutes);
app.use("/api/payments", paymentsRoutes);
app.use("/api/refunds", refundsRoutes);
app.use("/api/payouts", payoutsRoutes);
app.use("/api/wallet", walletRoutes);
app.use("/api/company", companyWalletRoutes);
app.use("/api/transactions", transactionsRoutes);
app.use("/api/admin/commissions", adminCommissionsRoutes);
app.use("/api/admin/refund-policies", adminRefundPoliciesRoutes);
app.use("/api/admin/reports", adminReportsRoutes);
app.use("/api/internal/finance", internalFinanceRoutes);
app.use("/api/invoices", invoicesRoutes);
app.use("/api/accounts", accountRoutes);
app.use("/api/operations", operationsRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ message: err.message || "Erreur serveur" });
});

app.listen(5000, () => {
  console.log("Server started");
  startTrajetsGenerationCron();
});