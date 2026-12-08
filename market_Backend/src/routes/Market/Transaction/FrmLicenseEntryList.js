const express = require("express");
const {
  getLicenseEntryList,
  getApplicantTypes,
  getWardsByOrg,
  getZonesByWard,
  getLicenseTypes,
  getTradeCategoriesForm,
  getTradeTypesByCategory,
  getTradeTypeRate,
  bindTradeTypeGrid,
  getArrearYears,
  getTradeDetails,
  getDocumentMasterList,
  getTradeTypeRatesByIds,
  fetchApplicationDetails,
  fetchExistingLicenseDetails,
  saveLicenseMedia,
  saveLicenseEntry,
  getLicenseAutofillDetails
} = require("../../../controllers/Market/Transaction/FrmLicenseEntryList");

const router = express.Router();

// Dropdown & lookup queries
router.post("/getLicenseEntryList", getLicenseEntryList);
router.post("/getApplicantTypes", getApplicantTypes);
router.post("/getWardsByOrg", getWardsByOrg);
router.post("/getZonesByWard", getZonesByWard);
router.post("/getLicenseTypes", getLicenseTypes);
router.post("/getTradeCategoriesForm", getTradeCategoriesForm);
router.post("/getTradeTypesByCategory", getTradeTypesByCategory);
router.post("/getTradeTypeRate", getTradeTypeRate);
router.post("/bindTradeTypeGrid", bindTradeTypeGrid);
router.post("/getArrearYears", getArrearYears);
router.post("/getTradeDetails", getTradeDetails);
router.post("/getDocumentMasterList", getDocumentMasterList);
router.post("/getTradeTypeRatesByIds", getTradeTypeRatesByIds);

// Application fetch, existing license lookup & BLOB persistence
router.post("/fetchApplicationDetails", fetchApplicationDetails);
router.post("/fetchExistingLicenseDetails", fetchExistingLicenseDetails);
router.post(
  "/saveLicenseMedia",
  express.json({ limit: "50mb" }),
  saveLicenseMedia,
  (err, req, res, next) => {
    if (err?.type === "entity.too.large" || err?.status === 413) {
      return res.status(413).json({
        success: false,
        errCode: 413,
        message: "Media payload exceeds the 50 MB limit.",
      });
    }
    return next(err);
  }
);


router.post("/aomk_licenseentry_ins", saveLicenseEntry);
router.post("/getLicenseAutofillDetails", getLicenseAutofillDetails);


module.exports = router;