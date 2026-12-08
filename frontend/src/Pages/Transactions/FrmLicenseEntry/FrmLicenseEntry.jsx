import React, {
  useState,
  useEffect,
  forwardRef,
  useRef,
  useImperativeHandle,
  useCallback,
} from "react";
import { useLocation, useSearchParams, useNavigate } from "react-router-dom";

import Header from "../../../HOC/Header/Header";
import Navbar from "../../../HOC/Navbar/Navbar";
import HeaderLabel from "../../../Components/HeaderLabel/HeaderLabel";

import { Nav, Tab, Container } from "react-bootstrap";
import { useLanguage } from "../../../Context/LanguageProvider";
import { Formik, Form, Field, ErrorMessage } from "formik";
import * as Yup from "yup";

import Label from "../../../Components/Label/Label";
import InputField from "../../../Components/InputField/InputField";
import CalendarIcon from "../../../Components/Calendar/CalendarIcon";
import SaveButton from "../../../Components/Buttons_save/Savebutton";
import Table from "../../../Components/Table/Table";
import LinkButton from "../../../Components/LinkButton/LinkButton";
import RadioButton from "../../../Components/RadioButton/RadioButton";
import FileUpload from "../../../Components/FileUpload/FileUpload";

import { useAuth } from "../../../Context/AuthContext";
import apiService from "../../../../apiService";


const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "";
const CURRENT_YEAR = new Date().getFullYear();
const MAX_DECIMAL_10_2 = 99999999.99;

const yesNoToYN = (value) => {
  if (value === "yes" || value === "Y") return "Y";
  return "N";
};

const ynToYesNo = (value) =>
  String(value || "").toUpperCase() === "Y" ? "yes" : "no";

// Mirrors .NET Difference(): int Years = ToYear.Year - FromYear.Year;
const calculateLicenseYears = (fromDate, toDate) => {
  if (!fromDate || !toDate) return 0;
  const start = fromDate instanceof Date ? fromDate : new Date(fromDate);
  const end = toDate instanceof Date ? toDate : new Date(toDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  return end.getFullYear() - start.getFullYear();
};

const sanitizeDelim = (val, fallback = ".") => {
  if (val === undefined || val === null) return fallback;
  const cleaned = String(val).replace(/[$#]/g, " ").trim();
  return cleaned.length > 0 ? cleaned : fallback;
};

const formatOracleDate = (dateVal) => {
  if (!dateVal) return null;
  const d = dateVal instanceof Date ? dateVal : new Date(dateVal);
  if (Number.isNaN(d.getTime())) return null;

  const months = [
    "JAN",
    "FEB",
    "MAR",
    "APR",
    "MAY",
    "JUN",
    "JUL",
    "AUG",
    "SEP",
    "OCT",
    "NOV",
    "DEC",
  ];
  const day = String(d.getDate()).padStart(2, "0");
  const month = months[d.getMonth()];
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
};

const parseDateSafe = (val) => {
  if (!val) return null;
  if (val instanceof Date) return Number.isNaN(val.getTime()) ? null : val;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
};

const fileToBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const base64Part = result.includes(",") ? result.split(",")[1] : result;
      resolve(base64Part);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

const resolveAssetUrl = (url) => {
  if (!url) return "";
  if (
    url.startsWith("http") ||
    url.startsWith("blob:") ||
    url.startsWith("data:")
  ) {
    return url;
  }
  const base = String(API_BASE_URL || "").replace(/\/+$/, "");
  const path = url.startsWith("/") ? url : `/${url}`;
  return `${base}${path}`;
};

// ======================================================
// VALIDATION SCHEMAS
// ======================================================

const primaryValidationSchema = Yup.object().shape({
  licenseNo: Yup.string().trim().max(50, "Maximum 50 characters allowed."),
  EngShopName: Yup.string()
    .trim()
    .min(2, "Shop name must be at least 2 characters.")
    .max(150, "Maximum 150 characters allowed.")
    .required("English shop name is required."),
  MarShopName: Yup.string().trim().max(150, "Maximum 150 characters allowed."),
  PanCard: Yup.string()
    .trim()
    .max(10, "Maximum 10 characters allowed.")
    .required("PAN card number is required."),
  ContactNo: Yup.string()
    .trim()
    .matches(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number.")
    .required("Contact number is required."),
  Email: Yup.string()
    .trim()
    .email("Enter a valid email address.")
    .max(100, "Maximum 100 characters allowed.")
    .required("Email is required."),
  ShopAddress: Yup.string()
    .trim()
    .min(3, "Address must be at least 3 characters.")
    .max(250, "Maximum 250 characters allowed.")
    .required("Shop address is required."),
  WardNo: Yup.string().required("Ward is required."),
  ZoneNo: Yup.string().required("Zone is required."),
  ArrearsAmount: Yup.number()
    .transform((val, orig) => (orig === "" ? undefined : val))
    .typeError("Arrears amount must be a number.")
    .min(0, "Cannot be negative.")
    .max(MAX_DECIMAL_10_2, "Exceeds maximum allowed amount."),
  fromDate: Yup.date()
    .nullable()
    .typeError("Select a valid From Date.")
    .required("From Date is required."),
  toDate: Yup.date()
    .nullable()
    .typeError("Select a valid To Date.")
    .required("To Date is required.")
    .min(Yup.ref("fromDate"), "To Date cannot be earlier than From Date."),
  amount: Yup.number()
    .transform((val, orig) => (orig === "" ? undefined : val))
    .typeError("Amount must be a number.")
    .min(0, "Cannot be negative.")
    .max(MAX_DECIMAL_10_2, "Exceeds maximum allowed amount.")
    .required("Amount is required."),
  OwnerName: Yup.string()
    .trim()
    .max(150, "Maximum 150 characters allowed.")
    .required("Owner name is required."),
  OwnerAddress: Yup.string()
    .trim()
    .max(250, "Maximum 250 characters allowed.")
    .required("Owner address is required."),
  AggrementType: Yup.string()
    .trim()
    .max(100, "Maximum 100 characters allowed.")
    .required("Agreement details are required."),
  UsedArea: Yup.number()
    .transform((val, orig) => (orig === "" ? undefined : val))
    .typeError("Area must be a number.")
    .positive("Area must be greater than 0.")
    .max(MAX_DECIMAL_10_2, "Area cannot exceed 99999999.99.")
    .required("Used area is required."),
  YearOfCommencement: Yup.number()
    .transform((val, orig) => (orig === "" ? undefined : val))
    .typeError("Year must be a valid 4-digit year.")
    .integer("Year must be a whole number.")
    .min(1900, "Year must be 1900 or later.")
    .max(CURRENT_YEAR, `Year cannot be greater than ${CURRENT_YEAR}.`)
    .required("Year of commencement is required."),
  FormNo: Yup.string()
    .trim()
    .max(50, "Maximum 50 characters allowed.")
    .required("Shop Act registration number is required."),
  NondaniFormNo: Yup.string()
    .trim()
    .max(50, "Maximum 50 characters allowed.")
    .required("Food license / registration number is required."),
});

const directorValidationSchema = Yup.object().shape({
  AAdharNo: Yup.string()
    .trim()
    .matches(/^\d{12}$/, "ID number must be exactly 12 digits.")
    .required("ID number is required."),
  SanchalakName: Yup.string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(150, "Maximum 150 characters allowed.")
    .required("Director name is required."),
  LicenseNo: Yup.string().trim().max(50, "Maximum 50 characters allowed."),
  ContactNo: Yup.string()
    .trim()
    .matches(/^(|[6-9]\d{9})$/, "Enter a valid 10-digit mobile number."),
  Email: Yup.string()
    .trim()
    .email("Enter a valid email address.")
    .max(100, "Maximum 100 characters allowed."),
  Gender: Yup.string().oneOf(["F", "M", "O"]).required("Gender is required."),
  Address: Yup.string().trim().max(250, "Maximum 250 characters allowed."),
  ApplicantType: Yup.string().required("Applicant type is required."),
  directorPhoto: Yup.mixed()
    .nullable()
    .required("Director photo is required.")
    .test("fileType", "Only JPG, JPEG, or PNG images are allowed.", (file) => {
      if (!file) return false;
      return ["image/jpeg", "image/jpg", "image/png"].includes(file.type);
    })
    .test("fileSize", "Image size must be 2 MB or less.", (file) => {
      if (!file) return false;
      return file.size <= 2 * 1024 * 1024;
    }),
});

// ======================================================
// 1. PRIMARY INFORMATION TAB
// ======================================================

const PrathmikMahitiTab = forwardRef(
  ({ onHydrateSecondary, mode = 1 }, ref) => {
    const { translate } = useLanguage();
    const { user } = useAuth();

    const UlbId =
      user?.ulbId ||
      user?.UlbId ||
      user?.orgId ||
      localStorage.getItem("ulbId") ||
      "";
    const resolvedOrgId = UlbId;
    const formikRef = useRef(null);
    const pendingHydrateRef = useRef(null);

    const [fromDate, setFromDate] = useState(() =>
      Number(mode) !== 2 ? new Date() : null,
    );
    const [toDate, setToDate] = useState(() =>
      Number(mode) !== 2 ? new Date() : null,
    );
    const [licDays, setLicDays] = useState(0);

    const [licenseTypeOptions, setLicenseTypeOptions] = useState([]);
    const [tradeCategories, setTradeCategories] = useState([]);
    const [tradeTypes, setTradeTypes] = useState([]);
    const [tradeRateList, setTradeRateList] = useState([]);
    const [tradeOptions, setTradeOptions] = useState([]);
    const [selectedTradeIds, setSelectedTradeIds] = useState([]);

    const [selectedTradeCategoryId, setSelectedTradeCategoryId] = useState("");
    const [loadingTradeTypes, setLoadingTradeTypes] = useState(false);

    const [wardOptions, setWardOptions] = useState([]);
    const [, setSelectedWardValue] = useState("");
    const [zoneOptions, setZoneOptions] = useState([]);

    const loadZonesForWard = useCallback(
      async (wardId, desiredZoneId = "") => {
        if (!wardId || !UlbId) {
          setZoneOptions([]);
          return;
        }
        try {
          const response = await apiService.post("getZonesByWard", {
            wardId: Number(wardId),
            orgId: Number(UlbId),
          });
          const zones = (response.data?.data || [])
            .filter(
              (item) =>
                (item.ZONEID ?? item.zoneid) !== null &&
                (item.ZONEID ?? item.zoneid) !== undefined,
            )
            .map((item) => ({
              label: item.ZONENAME ?? item.zonename ?? "",
              value: String(item.ZONEID ?? item.zoneid),
            }));
          setZoneOptions(zones);
          if (desiredZoneId !== "" && desiredZoneId != null) {
            formikRef.current?.setFieldValue("ZoneNo", String(desiredZoneId));
          }
        } catch (error) {
          console.error("Zone API error:", error);
          setZoneOptions([]);
        }
      },
      [UlbId],
    );

    useEffect(() => {
      if (!resolvedOrgId) return;

      const orgNum = Number(resolvedOrgId);

      const fetchWards = async () => {
        try {
          const response = await apiService.post("getWardsByOrg", {
            orgId: orgNum,
            org_id: orgNum,
          });
          const rows = Array.isArray(response.data?.data)
            ? response.data.data
            : Array.isArray(response.data)
              ? response.data
              : [];

          const wardData = rows
            .map((item) => ({
              label: item.WARDNAME ?? item.wardname ?? "",
              value: String(item.WARDID ?? item.wardid ?? ""),
            }))
            .filter((x) => x.value && x.label);

          setWardOptions(wardData);

          if (wardData.length === 1 && Number(mode) !== 2) {
            setSelectedWardValue(wardData[0].value);
            formikRef.current?.setFieldValue("WardNo", wardData[0].value);
            loadZonesForWard(wardData[0].value);
          }
        } catch (error) {
          console.error("Ward API error:", error);
          setWardOptions([]);
        }
      };

      const fetchLicenseTypes = async () => {
        try {
          const response = await apiService.post("getLicenseTypes", {});
          const rows = Array.isArray(response.data?.data)
            ? response.data.data
            : Array.isArray(response.data)
              ? response.data
              : [];

          const opts = rows
            .map((item) => ({
              label:
                item.VAR_LICENSETYPE_NAME ?? item.var_licensetype_name ?? "",
              value: String(
                item.NUM_LICENSETYPE_ID ?? item.num_licensetype_id ?? "",
              ),
            }))
            .filter((x) => x.value && x.label);

          setLicenseTypeOptions(opts);
          if (opts.length > 0 && !formikRef.current?.values?.licenseTypeId) {
            formikRef.current?.setFieldValue("licenseTypeId", opts[0].value);
          }
        } catch (error) {
          console.error("License type API error:", error);
        }
      };

      const fetchTradeCategories = async () => {
        try {
          const response = await apiService.post("getTradeCategoriesForm", {
            org_id: orgNum,
            orgId: orgNum,
          });

          const rows = Array.isArray(response.data?.data)
            ? response.data.data
            : Array.isArray(response.data)
              ? response.data
              : [];

          const mapped = rows
            .map((item) => ({
              label: String(
                item.VAR_TRADECATEGORY_NAME ??
                  item.var_tradecategory_name ??
                  item.TRADECATEGORYNAME ??
                  item.tradecategoryname ??
                  "",
              ).trim(),
              value: String(
                item.NUM_TRADECATEGORY_ID ??
                  item.num_tradecategory_id ??
                  item.TRADECATEGORYID ??
                  item.tradecategoryid ??
                  "",
              ).trim(),
            }))
            .filter((item) => item.value !== "" && item.label !== "");

          setTradeCategories(mapped);
        } catch (error) {
          console.error("Trade category API error:", error);
          setTradeCategories([]);
        }
      };

      const fetchTrades = async () => {
        try {
          const response = await apiService.post("getTradeDetails", {
            orgId: orgNum,
            org_id: orgNum,
          });

          const rows = Array.isArray(response.data?.data)
            ? response.data.data
            : Array.isArray(response.data)
              ? response.data
              : [];

          const mapped = rows
            .map((item) => ({
              value: String(
                item.TRADEID ?? item.tradeid ?? item.NUM_TRADE_ID ?? "",
              ).trim(),
              label: String(
                item.TRADENAME ?? item.tradename ?? item.VAR_TRADE_NAME ?? "",
              ).trim(),
            }))
            .filter((item) => item.value !== "" && item.label !== "");

          setTradeOptions(mapped);

          const validIdSet = new Set(mapped.map((m) => m.value));
          setSelectedTradeIds((prev) =>
            prev.filter((id) => validIdSet.has(String(id).trim())),
          );
        } catch (error) {
          console.error("Trade details API error:", error);
          setTradeOptions([]);
        }
      };

      fetchWards();
      fetchLicenseTypes();
      fetchTradeCategories();
      fetchTrades();
    }, [resolvedOrgId, mode, loadZonesForWard]);

    useEffect(() => {
      if (!selectedTradeCategoryId || !resolvedOrgId) {
        setTradeTypes([]);
        return;
      }

      const fetchTradeTypes = async () => {
        setLoadingTradeTypes(true);
        try {
          const orgNum = Number(resolvedOrgId);
          const catNum = Number(selectedTradeCategoryId);

          const response = await apiService.post("getTradeTypesByCategory", {
            tradeCategoryId: catNum,
            trade_category_id: catNum,
            orgId: orgNum,
            org_id: orgNum,
          });

          const rows = Array.isArray(response.data?.data)
            ? response.data.data
            : Array.isArray(response.data)
              ? response.data
              : [];

          const mapped = rows
            .map((item) => ({
              label: String(
                item.NUM_RATE_TRADETYPENAME ??
                  item.num_rate_tradetypename ??
                  item.TRADETYPENAME ??
                  item.tradetypename ??
                  "",
              ).trim(),
              value: String(
                item.NUM_RATE_ID ??
                  item.num_rate_id ??
                  item.TRADETYPEID ??
                  item.tradetypeid ??
                  "",
              ).trim(),
            }))
            .filter((item) => item.value !== "" && item.label !== "");

          setTradeTypes(mapped);
        } catch (error) {
          console.error("Trade type API error:", error);
          setTradeTypes([]);
        } finally {
          setLoadingTradeTypes(false);
        }
      };

      fetchTradeTypes();
    }, [selectedTradeCategoryId, resolvedOrgId]);

    const handleDateChange = (nextFrom, nextTo, setFieldValue) => {
      setFromDate(nextFrom);
      setToDate(nextTo);
      setFieldValue("fromDate", nextFrom);
      setFieldValue("toDate", nextTo);
      setLicDays(calculateLicenseYears(nextFrom, nextTo));
    };

    const hydrateFromPayload = useCallback(
      async (payload, fallbackLicenseNo = "") => {
        const rawApp = payload?.application ?? payload;
        const app = Array.isArray(rawApp) ? rawApp[0] : rawApp;
        if (!app) return;

        if (!formikRef.current) {
          pendingHydrateRef.current = { payload, fallbackLicenseNo };
          return;
        }

        const parsedFrom = parseDateSafe(
          app.DAT_APPLI_FROMDT ?? app.FROMDATE ?? app.FROM_DATE,
        );
        const parsedTo = parseDateSafe(
          app.DAT_APPLI_TODT ?? app.TODATE ?? app.TO_DATE,
        );

        const wardIdVal =
          app.NUM_APPLI_WARDID ?? app.WARDID ?? app.WARD_ID ?? "";
        const zoneIdVal =
          app.NUM_APPLI_ZONEID ?? app.ZONEID ?? app.ZONE_ID ?? "";
        const licTypeVal =
          app.NUM_APPLI_LICENSETYPEID ??
          app.LICENSETYPEID ??
          app.LICENSETYPE_ID ??
          "1";
        const arrearsVal =
          app.ARREARSAMT ??
          app.ARREASAMT ??
          app.NUM_MKTLICE_ARREARSAMT ??
          app.ARREARS_AMT ??
          "";
        const areaVal = app.NUM_APPLI_AREA ?? app.AREA ?? "";
        const busYearVal =
          app.NUM_APPLI_BUSSTARTYR ?? app.BUSSTARTYR ?? app.BUSINESSYEAR ?? "";
        const licDaysVal = app.NUM_APPLI_LICDAYS ?? app.LICDAYS;
        const contactVal =
          app.NUM_APPLI_CONTACTNO ?? app.CONTACTNO ?? app.MOBILENO ?? "";

        const nextValues = {
          ...(formikRef.current.values || {}),
          applicationNo: app.APPLICATIONNO ?? app.VAR_APPLI_APPLINO ?? "",
          licenseNo:
            app.VAR_MKTLICE_LICENCENO ??
            app.LICENCENO ??
            app.VAR_APPLI_OLDLICENCNO ??
            app.OLDLICENCNO ??
            app.APPLICATIONNO ??
            fallbackLicenseNo,
          EngShopName:
            app.VAR_APPLI_SHOPNAME ?? app.SHOPNAME ?? app.SHOP_NAME ?? "",
          MarShopName:
            app.VAR_APPLI_SHOPNAMEMAR ??
            app.SHOPNAMEMAR ??
            app.SHOP_NAME_MAR ??
            "",
          PanCard: app.VAR_APPLI_PANNO ?? app.PANNO ?? app.PAN_NO ?? "",
          ContactNo: contactVal != null ? String(contactVal) : "",
          Email: app.VAR_APPLI_EMAIL ?? app.EMAIL ?? "",
          ShopAddress:
            app.VAR_APPLI_ADDRESS ?? app.ADDRESS ?? app.SHOPADDRESS ?? "",
          WardNo: wardIdVal != null ? String(wardIdVal) : "",
          ZoneNo: zoneIdVal != null ? String(zoneIdVal) : "",
          ArrearsAmount: arrearsVal != null ? String(arrearsVal) : "",
          fromDate: parsedFrom,
          toDate: parsedTo,
          amount:
            app.AMOUNT != null
              ? String(app.AMOUNT)
              : app.NUM_APPLI_AMOUNT != null
                ? String(app.NUM_APPLI_AMOUNT)
                : "",
          licenseTypeId: licTypeVal != null ? String(licTypeVal) : "1",
          isItemManufactured: ynToYesNo(
            app.VAR_APPLI_ISPROD ?? app.ISPROD ?? app.IS_PROD,
          ),
          isOwnBrandBusinessNo: ynToYesNo(
            app.VAR_APPLI_OWNSPACE ?? app.OWNSPACE ?? app.OWN_SPACE,
          ),
          OwnerName:
            app.VAR_APPLI_PLACEOWNERNAME ??
            app.PLACEOWNERNAME ??
            app.OWNERNAME ??
            "",
          OwnerAddress:
            app.VAR_APPLI_PLACEOWNERADDRESS ??
            app.PLACEOWNERADDRESS ??
            app.OWNERADDRESS ??
            "",
          AggrementType:
            app.VAR_APPLI_AGRMENTWITH ??
            app.AGRMENTWITH ??
            app.AGREEMENTWITH ??
            "",
          UsedArea: areaVal != null ? String(areaVal) : "",
          YearOfCommencement: busYearVal != null ? String(busYearVal) : "",
          FormNo:
            app.VAR_APPLI_SHOPACTNO ?? app.SHOPACTNO ?? app.SHOP_ACT_NO ?? "",
          NoObjectionCertificate: ynToYesNo(
            app.VAR_APPLI_ISCORPNOC ?? app.ISCORPNOC ?? app.IS_CORP_NOC,
          ),
          NondaniFormNo:
            app.VAR_APPLI_FOODLICNO ?? app.FOODLICNO ?? app.FOOD_LIC_NO ?? "",
        };

        formikRef.current.setValues(nextValues, false);

        setFromDate(parsedFrom);
        setToDate(parsedTo);
        setLicDays(
          licDaysVal != null
            ? Number(licDaysVal)
            : calculateLicenseYears(parsedFrom, parsedTo),
        );

        if (wardIdVal != null && String(wardIdVal) !== "") {
          const wardStr = String(wardIdVal);
          setSelectedWardValue(wardStr);
          await loadZonesForWard(
            wardStr,
            zoneIdVal != null ? String(zoneIdVal) : "",
          );
        }

        if (
          Array.isArray(payload?.tradeTypes) &&
          payload.tradeTypes.length > 0
        ) {
          setTradeRateList(
            payload.tradeTypes.map((t) => ({
              tradeCategoryId:
                (t.TRADECATEGORYID ?? t.tradecategoryid)
                  ? String(t.TRADECATEGORYID ?? t.tradecategoryid)
                  : "",
              tradeCategoryName:
                t.TRADECATEGORYNAME ?? t.tradecategoryname ?? "",
              tradeTypeId: String(
                t.TRADETYPEID ??
                  t.tradetypeid ??
                  t.NUM_APPLITRADETYPE_TRDTYPID ??
                  "",
              ),
              tradeTypeName:
                t.TRADETYPENAME ?? t.TRADETYPE ?? t.tradetype ?? "",
              rate: Number(t.RATE ?? t.Rate ?? t.rate ?? 0),
            })),
          );
        }

        if (Array.isArray(payload?.trades) && payload.trades.length > 0) {
          const hydratedIds = payload.trades
            .map((t) =>
              String(
                t.NUM_APPLITRADE_TRADEID ??
                  t.num_applitrade_tradeid ??
                  t.TRADEID ??
                  t.tradeid ??
                  "",
              ).trim(),
            )
            .filter(Boolean);

          setSelectedTradeIds((prev) => {
            const validIdSet = new Set(tradeOptions.map((o) => o.value));
            const merged = Array.from(new Set([...prev, ...hydratedIds]));
            return validIdSet.size > 0
              ? merged.filter((id) => validIdSet.has(id))
              : merged;
          });
        }
      },
      [loadZonesForWard, tradeOptions],
    );

    useEffect(() => {
      if (formikRef.current && pendingHydrateRef.current) {
        const queued = pendingHydrateRef.current;
        pendingHydrateRef.current = null;
        hydrateFromPayload(queued.payload, queued.fallbackLicenseNo);
      }
    }, [hydrateFromPayload]);

    const handleFetchExistingLicense = async (oldLicNo) => {
      const trimmed = String(oldLicNo || "").trim();
      if (!trimmed || !UlbId) return;

      try {
        const res = await apiService.post("fetchExistingLicenseDetails", {
          oldLicencNo: trimmed,
          orgId: Number(UlbId),
        });

        const payload = res?.data?.data;
        if (!payload?.application) return;

        await hydrateFromPayload(payload, trimmed);

        if (typeof onHydrateSecondary === "function") {
          onHydrateSecondary(payload);
        }
      } catch (err) {
        if (err?.response?.status === 404) {
          alert("No Licence Found");
        } else {
          console.error("Fetch existing license error:", err);
        }
      }
    };

    const handleAddTrade = (values, setFieldValue) => {
      const numericRate = Number(values.Rate);

      if (
        !values.TradeCategory ||
        !values.TradeType ||
        values.Rate === "" ||
        Number.isNaN(numericRate) ||
        numericRate < 0 ||
        numericRate > MAX_DECIMAL_10_2
      ) {
        alert(
          "Please select Trade Category, Trade Type, and a valid Rate (0 to 99999999.99).",
        );
        return;
      }

      const alreadyExists = tradeRateList.some(
        (item) => String(item.tradeTypeId) === String(values.TradeType),
      );

      if (alreadyExists) {
        alert("This trade type is already added.");
        return;
      }

      const category = tradeCategories.find(
        (item) => item.value === String(values.TradeCategory),
      );

      const type = tradeTypes.find(
        (item) => item.value === String(values.TradeType),
      );

      const nextList = [
        ...tradeRateList,
        {
          tradeCategoryId: values.TradeCategory,
          tradeCategoryName: category?.label || "",
          tradeTypeId: values.TradeType,
          tradeTypeName: type?.label || "",
          rate: numericRate,
        },
      ];

      setTradeRateList(nextList);

      const totalAmt = nextList.reduce(
        (sum, r) => sum + (Number(r.rate) || 0),
        0,
      );

      setFieldValue("amount", totalAmt);

      setFieldValue("TradeCategory", "");
      setFieldValue("TradeType", "");
      setFieldValue("Rate", "");

      setSelectedTradeCategoryId("");
      setTradeTypes([]);
    };

    const handleRemoveTrade = (index, setFieldValue) => {
      setTradeRateList((previous) => {
        const nextList = previous.filter((_, i) => i !== index);
        const totalAmt = nextList.reduce(
          (sum, r) => sum + (Number(r.rate) || 0),
          0,
        );
        setFieldValue("amount", totalAmt);
        return nextList;
      });
    };

    useImperativeHandle(ref, () => ({
      getValues: () => {
        const validTradeIdSet = new Set(
          (tradeOptions || []).map((opt) => String(opt.value).trim()),
        );
        const filteredSelectedTradeIds = (selectedTradeIds || []).filter((id) =>
          validTradeIdSet.has(String(id).trim()),
        );

        return {
          ...(formikRef.current?.values || {}),
          tradeRateList,
          tradeOptions,
          selectedTradeIds: filteredSelectedTradeIds,
          licDays,
        };
      },
      validate: async () => {
        if (!formikRef.current) return {};
        const errors = await formikRef.current.validateForm();
        const allTouched = Object.keys(formikRef.current.initialValues).reduce(
          (acc, key) => ({ ...acc, [key]: true }),
          {},
        );
        formikRef.current.setTouched(allTouched, false);
        return errors;
      },
      hydrateFromApplication: async (payload) => {
        await hydrateFromPayload(payload);
      },
    }));

    const initialValues = {
      applicationNo: "",
      licenseNo: "",
      EngShopName: "",
      MarShopName: "",
      PanCard: "",
      ContactNo: "",
      Email: "",
      ShopAddress: "",
      WardNo: "",
      ZoneNo: "",
      licenseTypeId: "1",
      ArrearsAmount: "",
      fromDate: Number(mode) !== 2 ? fromDate : null,
      toDate: Number(mode) !== 2 ? toDate : null,
      amount: "",
      TradeCategory: "",
      TradeType: "",
      Rate: "",
      isItemManufactured: "no",
      isOwnBrandBusinessNo: "no",
      OwnerName: "",
      OwnerAddress: "",
      AggrementType: "",
      UsedArea: "",
      YearOfCommencement: "",
      FormNo: "",
      NoObjectionCertificate: "no",
      NondaniFormNo: "",
    };

    return (
      <Formik
        innerRef={formikRef}
        initialValues={initialValues}
        validationSchema={primaryValidationSchema}
        onSubmit={() => {}}
      >
        {({ setFieldValue, values, errors, touched }) => (
          <Form>
            {/* ROW 1 */}
            <div className="row mb-3 mt-4">
              <div className="col-md-4">
                <Label
                  text={`${translate(
                    "परवाना क्रमांक किंवा परवाना धारक किंवा नोंदणी क्रमांक",
                  )} :`}
                />
                <Field
                  name="licenseNo"
                  component={InputField}
                  className="form-control"
                  type="text"
                  maxLength={50}
                  onBlur={(e) => {
                    if (Number(mode) !== 2 && e.target.value.trim()) {
                      handleFetchExistingLicense(e.target.value);
                    }
                  }}
                />
                <ErrorMessage
                  name="licenseNo"
                  component="div"
                  className="text-danger small"
                />
              </div>

              <div className="col-md-4">
                <Label
                  text={`${translate("दुकानाचे नाव इंग्रजी")} :`}
                  required
                />
                <Field
                  name="EngShopName"
                  component={InputField}
                  className="form-control"
                  type="text"
                  maxLength={150}
                />
                <ErrorMessage
                  name="EngShopName"
                  component="div"
                  className="text-danger small"
                />
              </div>

              <div className="col-md-4">
                <Label text={`${translate("दुकानाचे नाव मराठी")} :`} />
                <Field
                  name="MarShopName"
                  component={InputField}
                  className="form-control"
                  type="text"
                  maxLength={150}
                />
                <ErrorMessage
                  name="MarShopName"
                  component="div"
                  className="text-danger small"
                />
              </div>
            </div>

            {/* ROW 2 */}
            <div className="row mb-3">
              <div className="col-md-4">
                <Label text={`${translate("पॅनकार्ड")} :`} required />
                <Field
                  name="PanCard"
                  component={InputField}
                  className="form-control"
                  type="text"
                  maxLength={10}
                  onChange={(e) =>
                    setFieldValue("PanCard", e.target.value.toUpperCase())
                  }
                />
                <ErrorMessage
                  name="PanCard"
                  component="div"
                  className="text-danger small"
                />
              </div>

              <div className="col-md-4">
                <Label text={`${translate("संपर्क क्र.")} :`} required />
                <Field
                  name="ContactNo"
                  component={InputField}
                  className="form-control"
                  type="text"
                  maxLength={10}
                  onChange={(e) => {
                    const digitsOnly = e.target.value
                      .replace(/\D/g, "")
                      .slice(0, 10);
                    setFieldValue("ContactNo", digitsOnly);
                  }}
                />
                <ErrorMessage
                  name="ContactNo"
                  component="div"
                  className="text-danger small"
                />
              </div>

              <div className="col-md-4">
                <Label text={`${translate("ई-मेल")} :`} required />
                <Field
                  name="Email"
                  component={InputField}
                  className="form-control"
                  type="email"
                  maxLength={100}
                />
                <ErrorMessage
                  name="Email"
                  component="div"
                  className="text-danger small"
                />
              </div>
            </div>

            {/* ROW 3 */}
            <div className="row mb-3">
              <div className="col-md-4">
                <Label text={`${translate("दुकानाचा पत्ता")} :`} required />
                <Field
                  name="ShopAddress"
                  component={InputField}
                  className="form-control"
                  type="text"
                  maxLength={250}
                />
                <ErrorMessage
                  name="ShopAddress"
                  component="div"
                  className="text-danger small"
                />
              </div>

              <div className="col-md-4">
                <Label text={`${translate("वार्ड क्र.")} :`} required />
                <Field
                  name="WardNo"
                  component={InputField}
                  className="form-control"
                  type="dropdown"
                  options={wardOptions}
                  onChange={(event) => {
                    const wardId = event.target.value;
                    setSelectedWardValue(wardId);
                    setFieldValue("WardNo", wardId);
                    setFieldValue("ZoneNo", "");
                    loadZonesForWard(wardId);
                  }}
                />
                <ErrorMessage
                  name="WardNo"
                  component="div"
                  className="text-danger small"
                />
              </div>

              <div className="col-md-4">
                <Label text={`${translate("झोन क्र.")} :`} required />
                <Field
                  name="ZoneNo"
                  component={InputField}
                  className="form-control"
                  type="dropdown"
                  options={zoneOptions}
                />
                <ErrorMessage
                  name="ZoneNo"
                  component="div"
                  className="text-danger small"
                />
              </div>
            </div>

            {/* ROW 4 */}
            <div className="row mb-3">
              <div className="col-md-4">
                <Label text={`${translate("Arrears Amount")} :`} />
                <Field
                  name="ArrearsAmount"
                  component={InputField}
                  className="form-control"
                  type="number"
                  min="0"
                  step="0.01"
                />
                <ErrorMessage
                  name="ArrearsAmount"
                  component="div"
                  className="text-danger small"
                />
              </div>

              <div className="col-md-4">
                <Label text={`${translate("दिनांक पासून")} :`} required />
                <CalendarIcon
                  name="fromDate"
                  selectedDate={fromDate}
                  setSelectedDate={(date) =>
                    handleDateChange(date, toDate, setFieldValue)
                  }
                  placeholder="DD/MM/YYYY"
                  autoSelectToday={Number(mode) !== 2}
                  className={
                    errors.fromDate && touched.fromDate ? "is-invalid" : ""
                  }
                />
                <ErrorMessage
                  name="fromDate"
                  component="div"
                  className="text-danger small"
                />
              </div>

              <div className="col-md-4">
                <Label text={`${translate("दिनांक पर्यंत")} :`} required />
                <CalendarIcon
                  name="toDate"
                  selectedDate={toDate}
                  setSelectedDate={(date) =>
                    handleDateChange(fromDate, date, setFieldValue)
                  }
                  placeholder="DD/MM/YYYY"
                  autoSelectToday={Number(mode) !== 2}
                  className={
                    errors.toDate && touched.toDate ? "is-invalid" : ""
                  }
                />
                <ErrorMessage
                  name="toDate"
                  component="div"
                  className="text-danger small"
                />
              </div>
            </div>

            {/* ROW 5 */}
            <div className="row mb-3">
              <div className="col-md-4">
                <Label text={`${translate("रक्कम")} :`} required />
                <Field
                  name="amount"
                  component={InputField}
                  type="number"
                  min="0"
                  step="0.01"
                  className="form-control"
                  placeholder={translate("रक्कम")}
                />
                <ErrorMessage
                  name="amount"
                  component="div"
                  className="text-danger small"
                />
              </div>

              <div className="col-md-4">
                <Label text={`${translate("Trade Category")} :`} required />
                <Field
                  as="select"
                  name="TradeCategory"
                  value={values.TradeCategory}
                  className="form-control"
                  onChange={(event) => {
                    const value = event.target.value;
                    setSelectedTradeCategoryId(value);
                    setFieldValue("TradeCategory", value);
                    setFieldValue("TradeType", "");
                    setFieldValue("Rate", "");
                    setTradeTypes([]);
                  }}
                >
                  <option value="">Select Trade Category</option>
                  {tradeCategories.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </Field>
              </div>

              <div className="col-md-4">
                <Label text={`${translate("Trade Type")} :`} required />
                <Field
                  as="select"
                  name="TradeType"
                  value={values.TradeType}
                  className="form-control"
                  disabled={!selectedTradeCategoryId || loadingTradeTypes}
                  onChange={async (event) => {
                    const tradeTypeId = event.target.value;
                    setFieldValue("TradeType", tradeTypeId);
                    setFieldValue("Rate", "");

                    if (!tradeTypeId || !selectedTradeCategoryId || !UlbId) {
                      return;
                    }

                    try {
                      const response = await apiService.post(
                        "getTradeTypeRate",
                        {
                          orgId: Number(UlbId),
                          tradeTypeId: Number(tradeTypeId),
                          tradeCategoryId: Number(selectedTradeCategoryId),
                        },
                      );

                      const firstRow = response.data?.data?.[0];
                      const rate =
                        firstRow?.NUM_RATE_RATE ?? firstRow?.TRADERATE;

                      setFieldValue("Rate", rate ?? "");

                      if (rate == null) {
                        alert("No rate found for this trade.");
                      }
                    } catch (error) {
                      console.error("Trade rate API error:", error);
                      setFieldValue("Rate", "");
                      alert("Unable to load trade rate.");
                    }
                  }}
                >
                  <option value="">
                    {loadingTradeTypes
                      ? "Loading Trade Types..."
                      : "Select Trade Type"}
                  </option>
                  {tradeTypes.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </Field>
              </div>
            </div>

            {/* ROW 6 */}
            <div className="row mb-3 align-items-end">
              <div className="col-md-4">
                <Label text={`${translate("Rate")} :`} required />
                <Field
                  name="Rate"
                  component={InputField}
                  type="number"
                  min="0"
                  step="0.01"
                  className="form-control"
                />
              </div>

              <div className="col-md-4">
                <Label text={`${translate("License Type")} :`} />
                <Field
                  as="select"
                  name="licenseTypeId"
                  className="form-control"
                >
                  {licenseTypeOptions.length === 0 ? (
                    <option value="1">Standard</option>
                  ) : (
                    licenseTypeOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))
                  )}
                </Field>
              </div>

              <div className="col-md-4">
                <SaveButton
                  type="button"
                  text={translate("Add To List")}
                  onClick={() => handleAddTrade(values, setFieldValue)}
                />
              </div>
            </div>

            {/* TRADE TABLE */}
            <div className="table-container mt-4">
              <Table
                headers={[
                  translate("काढा"),
                  translate("Trade Category"),
                  translate("व्यवसायाचे स्वरूप"),
                  translate("दर"),
                ]}
                data={tradeRateList.map((item, index) => ({
                  remove: (
                    <LinkButton
                      text={translate("Remove")}
                      onClick={() => handleRemoveTrade(index, setFieldValue)}
                    />
                  ),
                  category: item.tradeCategoryName,
                  tradeType: item.tradeTypeName,
                  rate: item.rate,
                }))}
                keyMapping={{
                  [translate("काढा")]: "remove",
                  [translate("Trade Category")]: "category",
                  [translate("व्यवसायाचे स्वरूप")]: "tradeType",
                  [translate("दर")]: "rate",
                }}
              />
            </div>

            {/* TRADE SELECTION CHECKLIST (grdTradeDtls) */}
            {tradeOptions.length > 0 && (
              <div className="mt-4">
                <Label text={`${translate("व्यवसायाचे प्रकार")} :`} required />
                <div
                  className="border rounded p-3 mt-1"
                  style={{ maxHeight: "220px", overflowY: "auto" }}
                >
                  <div className="row g-2">
                    {tradeOptions.map((trade) => {
                      const isChecked = selectedTradeIds.includes(trade.value);
                      return (
                        <div className="col-md-4 col-sm-6" key={trade.value}>
                          <div className="form-check">
                            <input
                              type="checkbox"
                              className="form-check-input"
                              id={`trade-opt-${trade.value}`}
                              checked={isChecked}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setSelectedTradeIds((prev) =>
                                  checked
                                    ? prev.includes(trade.value)
                                      ? prev
                                      : [...prev, trade.value]
                                    : prev.filter((id) => id !== trade.value),
                                );
                              }}
                            />
                            <label
                              className="form-check-label"
                              htmlFor={`trade-opt-${trade.value}`}
                            >
                              {trade.label}
                            </label>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <hr />

            {/* MANUFACTURING AND OWN SPACE */}
            <div className="row mb-3 align-items-center">
              <div className="col-md-4">
                <Label text={`${translate("वस्तू निर्मित आहे का")} :`} />
                <div className="d-flex gap-3 mt-2">
                  <Field
                    name="isItemManufactured"
                    component={RadioButton}
                    label={translate("होय")}
                    value="yes"
                    id="isItemManufacturedYes"
                  />
                  <Field
                    name="isItemManufactured"
                    component={RadioButton}
                    label={translate("नाही")}
                    value="no"
                    id="isItemManufacturedNo"
                  />
                </div>
              </div>

              <div className="col-md-4">
                <Label
                  text={`${translate(
                    "स्वतःच्या मालकीच्या जागेत व्यवसाय करीत आहे का",
                  )} :`}
                />
                <div className="d-flex gap-3 mt-2">
                  <Field
                    name="isOwnBrandBusinessNo"
                    component={RadioButton}
                    label={translate("होय")}
                    value="yes"
                    id="isOwnBrandBusinessYes"
                  />
                  <Field
                    name="isOwnBrandBusinessNo"
                    component={RadioButton}
                    label={translate("नाही")}
                    value="no"
                    id="isOwnBrandBusinessNo"
                  />
                </div>
              </div>
            </div>

            {/* OWNER DETAILS */}
            <div className="row mb-3 mt-4">
              <div className="col-md-4">
                <Label text={`${translate("जागा मालकाचे नाव")} :`} required />
                <Field
                  name="OwnerName"
                  component={InputField}
                  className="form-control"
                  type="text"
                  maxLength={150}
                />
                <ErrorMessage
                  name="OwnerName"
                  component="div"
                  className="text-danger small"
                />
              </div>

              <div className="col-md-4">
                <Label text={`${translate("जागा मालकाचा पत्ता")} :`} required />
                <Field
                  name="OwnerAddress"
                  component={InputField}
                  className="form-control"
                  type="text"
                  maxLength={250}
                />
                <ErrorMessage
                  name="OwnerAddress"
                  component="div"
                  className="text-danger small"
                />
              </div>

              <div className="col-md-4">
                <Label
                  text={`${translate("भाडे करार कोणासोबत केलेला आहे")} :`}
                  required
                />
                <Field
                  name="AggrementType"
                  component={InputField}
                  className="form-control"
                  type="text"
                  maxLength={100}
                />
                <ErrorMessage
                  name="AggrementType"
                  component="div"
                  className="text-danger small"
                />
              </div>
            </div>

            {/* SHOP DETAILS */}
            <div className="row mb-3 mt-4">
              <div className="col-md-4">
                <Label
                  text={`${translate(
                    "वापरात असलेले जागेचे क्षेत्र चौ. फुट मध्ये",
                  )} :`}
                  required
                />
                <Field
                  name="UsedArea"
                  component={InputField}
                  className="form-control"
                  type="number"
                  min="0.01"
                  step="0.01"
                />
                <ErrorMessage
                  name="UsedArea"
                  component="div"
                  className="text-danger small"
                />
              </div>

              <div className="col-md-4">
                <Label
                  text={`${translate("व्यवसाय सुरु केल्याचे वर्ष")} :`}
                  required
                />
                <Field
                  name="YearOfCommencement"
                  component={InputField}
                  className="form-control"
                  type="number"
                  min="1900"
                  max={CURRENT_YEAR}
                />
                <ErrorMessage
                  name="YearOfCommencement"
                  component="div"
                  className="text-danger small"
                />
              </div>

              <div className="col-md-4">
                <Label
                  text={`${translate("शॉप ऍक्ट नोंदणी क्र.")} :`}
                  required
                />
                <Field
                  name="FormNo"
                  component={InputField}
                  className="form-control"
                  type="text"
                  maxLength={50}
                />
                <ErrorMessage
                  name="FormNo"
                  component="div"
                  className="text-danger small"
                />
              </div>
            </div>

            {/* NOC AND FOOD LICENSE */}
            <div className="row mb-3 align-items-center">
              <div className="col-md-8">
                <Label
                  text={`${translate(
                    "व्यवसायासाठी म. न. पा. चे नाहरकत प्रमाणपत्र घेतले आहे का",
                  )} :`}
                />
                <div className="d-flex gap-3 mt-2">
                  <Field
                    name="NoObjectionCertificate"
                    component={RadioButton}
                    label={translate("होय")}
                    value="yes"
                    id="nocYes"
                  />
                  <Field
                    name="NoObjectionCertificate"
                    component={RadioButton}
                    label={translate("नाही")}
                    value="no"
                    id="nocNo"
                  />
                </div>
              </div>

              <div className="col-md-4">
                <Label
                  text={`${translate(
                    "अन्न व औषध प्रशासन कायद्यान्वये नोंदणी क्र.",
                  )} :`}
                  required
                />
                <Field
                  name="NondaniFormNo"
                  component={InputField}
                  className="form-control"
                  type="text"
                  maxLength={50}
                />
                <ErrorMessage
                  name="NondaniFormNo"
                  component="div"
                  className="text-danger small"
                />
              </div>
            </div>

            <hr />
          </Form>
        )}
      </Formik>
    );
  },
);

// ======================================================
// 2. DIRECTOR INFORMATION TAB
// ======================================================

const SanchalakMahitiTab = forwardRef((_props, ref) => {
  const { translate } = useLanguage();
  const { user } = useAuth();

  const UlbId =
    user?.ulbId ||
    user?.UlbId ||
    user?.orgId ||
    localStorage.getItem("ulbId") ||
    "";
  const [applicationTypes, setApplicationTypes] = useState([]);
  const [directorList, setDirectorList] = useState([]);
  const pendingDirectorsRef = useRef(null);

  const initialValues = {
    AAdharNo: "",
    SanchalakName: "",
    LicenseNo: "",
    ContactNo: "",
    Email: "",
    Gender: "F",
    Address: "",
    ApplicantType: "",
    directorPhoto: null,
  };

  const mapDirectorRows = useCallback((rows = []) => {
    return rows.map((d, idx) => {
      const rawImg =
        d.IMGDIRECTORIMAGE_BASE64 ??
        d.imgDirectorImage ??
        d.IMGDIRECTORIMAGE ??
        "";
      const trimmedImg = typeof rawImg === "string" ? rawImg.trim() : "";
      const isDataUrl = trimmedImg.startsWith("data:image/");
      const isPathOrHttpUrl =
        trimmedImg.startsWith("http://") ||
        trimmedImg.startsWith("https://") ||
        trimmedImg.startsWith("blob:") ||
        trimmedImg.startsWith("/generated_images/") ||
        trimmedImg.startsWith("/uploads/");
      const isRawBase64 =
        !isDataUrl &&
        !isPathOrHttpUrl &&
        trimmedImg.length > 100 &&
        /^[A-Za-z0-9+/=\r\n]+$/.test(trimmedImg);
      const cleanBase64 = isDataUrl
        ? trimmedImg.replace(/^data:image\/[^;]+;base64,/, "")
        : isRawBase64
          ? trimmedImg
          : null;
      const imgSrc = cleanBase64
        ? isDataUrl
          ? trimmedImg
          : `data:image/jpeg;base64,${cleanBase64}`
        : trimmedImg
          ? resolveAssetUrl(trimmedImg)
          : "";

      return {
        localId: `db-${d.DIRECTORID ?? d.directorId ?? idx}-${idx}`,
        DIRECTORID: d.DIRECTORID ?? d.directorId ?? idx + 1,
        ADHARNO:
          (d.ADHARNO ?? d.adharno) != null
            ? String(d.ADHARNO ?? d.adharno)
            : "",
        DIRCTORNAME: d.DIRCTORNAME ?? d.dirctorname ?? "",
        VOTERID: d.VOTERID ?? d.VoterId ?? "",
        MOBILENO:
          (d.MOBILENO ?? d.mobileno) != null
            ? String(d.MOBILENO ?? d.mobileno)
            : "",
        EMAIL: d.EMAIL ?? d.email ?? "",
        GENDER: d.GENDER ?? d.gender ?? "O",
        ADDRESS: d.ADDRESS ?? d.address ?? "",
        APPLITYPEID:
          (d.APPLITYPEID ?? d.applitypeid) != null
            ? String(d.APPLITYPEID ?? d.applitypeid)
            : "",
        APPLITYPENAME: d.APPLITYPENAME ?? d.applitypename ?? "",
        directorImage: imgSrc,
        _existingBase64: cleanBase64,
      };
    });
  }, []);

  useEffect(() => {
    if (!UlbId) return;
    const fetchApplicationTypes = async () => {
      try {
        const response = await apiService.post("getApplicantTypes", {
          ulbId: Number(UlbId),
          orgId: Number(UlbId),
        });
        setApplicationTypes(
          (response.data?.data || []).map((item) => ({
            label:
              item.APPLICATIONTYPENAME ??
              item.VAR_APPLITYPE_NAME ??
              item.var_applitype_name ??
              "",
            value: String(
              item.APPLICATIONTYPEID ??
                item.NUM_APPLITYPE_ID ??
                item.num_applitype_id ??
                "",
            ),
          })),
        );
      } catch (error) {
        console.error("Applicant type API error:", error);
      }
    };
    fetchApplicationTypes();
  }, [UlbId]);

  const handleAddDirector = (values, { resetForm }) => {
    const applicantType = applicationTypes.find(
      (item) => item.value === String(values.ApplicantType),
    );
    const photoUrl = URL.createObjectURL(values.directorPhoto);

    setDirectorList((previous) => [
      ...previous,
      {
        localId: `${Date.now()}-${previous.length}`,
        DIRECTORID: previous.length + 1,
        ADHARNO: values.AAdharNo.trim(),
        DIRCTORNAME: values.SanchalakName.trim(),
        VOTERID: (values.LicenseNo || "").trim(),
        MOBILENO: (values.ContactNo || "").trim(),
        EMAIL: (values.Email || "").trim(),
        GENDER: values.Gender,
        ADDRESS: (values.Address || "").trim(),
        APPLITYPEID: values.ApplicantType,
        APPLITYPENAME: applicantType?.label || "",
        directorImage: photoUrl,
        _photoFile: values.directorPhoto,
        _photoUrl: photoUrl,
      },
    ]);

    resetForm({ values: initialValues });
  };

  const handleDeleteDirector = (localId) => {
    setDirectorList((previous) => {
      const removed = previous.find((item) => item.localId === localId);
      if (removed?._photoUrl) {
        URL.revokeObjectURL(removed._photoUrl);
      }
      return previous.filter((item) => item.localId !== localId);
    });
  };

  useImperativeHandle(ref, () => ({
    getDirectorDetails: () =>
      directorList.map((director) => {
        const copy = { ...director };
        delete copy._photoUrl;
        return copy;
      }),
    hydrateDirectors: (rows = []) => {
      if (Array.isArray(rows) && rows.length > 0) {
        pendingDirectorsRef.current = rows;
        setDirectorList(mapDirectorRows(rows));
      }
    },
  }));

  return (
    <Formik
      initialValues={initialValues}
      validationSchema={directorValidationSchema}
      onSubmit={handleAddDirector}
    >
      {({ setFieldValue, values, submitForm }) => (
        <Form>
          <div className="row mb-3 mt-4">
            <div className="col-md-4">
              <Label
                text={`${translate("संचालकांचा आधार क्रमांक")} :`}
                required
              />
              <Field
                name="AAdharNo"
                component={InputField}
                className="form-control"
                type="text"
                maxLength={12}
                onChange={(e) => {
                  const digitsOnly = e.target.value
                    .replace(/\D/g, "")
                    .slice(0, 12);
                  setFieldValue("AAdharNo", digitsOnly);
                }}
              />
              <ErrorMessage
                name="AAdharNo"
                component="div"
                className="text-danger small"
              />
            </div>

            <div className="col-md-4">
              <Label text={`${translate("संचालकांचा नाव")} :`} required />
              <Field
                name="SanchalakName"
                component={InputField}
                className="form-control"
                type="text"
                maxLength={150}
              />
              <ErrorMessage
                name="SanchalakName"
                component="div"
                className="text-danger small"
              />
            </div>

            <div className="col-md-4">
              <Label text={`${translate("Voter ID Card No / License No")} :`} />
              <Field
                name="LicenseNo"
                component={InputField}
                className="form-control"
                type="text"
                maxLength={50}
              />
              <ErrorMessage
                name="LicenseNo"
                component="div"
                className="text-danger small"
              />
            </div>
          </div>

          <div className="row mb-3 mt-4">
            <div className="col-md-4">
              <Label text={`${translate("संपर्क क्र.")} :`} />
              <Field
                name="ContactNo"
                component={InputField}
                className="form-control"
                type="text"
                maxLength={10}
                onChange={(e) => {
                  const digitsOnly = e.target.value
                    .replace(/\D/g, "")
                    .slice(0, 10);
                  setFieldValue("ContactNo", digitsOnly);
                }}
              />
              <ErrorMessage
                name="ContactNo"
                component="div"
                className="text-danger small"
              />
            </div>

            <div className="col-md-4">
              <Label text={`${translate("ई-मेल")} :`} />
              <Field
                name="Email"
                component={InputField}
                className="form-control"
                type="email"
                maxLength={100}
              />
              <ErrorMessage
                name="Email"
                component="div"
                className="text-danger small"
              />
            </div>

            <div className="col-md-4">
              <Label text={`${translate("लिंग")} :`} />
              <div className="d-flex gap-3 mt-2">
                <Field
                  name="Gender"
                  component={RadioButton}
                  label={translate("स्त्री")}
                  value="F"
                  id="directorFemale"
                />
                <Field
                  name="Gender"
                  component={RadioButton}
                  label={translate("पुरुष")}
                  value="M"
                  id="directorMale"
                />
                <Field
                  name="Gender"
                  component={RadioButton}
                  label={translate("ईतर")}
                  value="O"
                  id="directorOther"
                />
              </div>
            </div>
          </div>

          <div className="row mb-3 mt-4">
            <div className="col-md-4">
              <Label text={`${translate("पत्ता")} :`} />
              <Field
                name="Address"
                component={InputField}
                className="form-control"
                type="text"
                maxLength={250}
              />
              <ErrorMessage
                name="Address"
                component="div"
                className="text-danger small"
              />
            </div>

            <div className="col-md-4">
              <Label text={`${translate("अर्जदार प्रकार")} :`} required />
              <Field as="select" name="ApplicantType" className="form-control">
                <option value="">Select Applicant Type</option>
                {applicationTypes.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </Field>
              <ErrorMessage
                name="ApplicantType"
                component="div"
                className="text-danger small"
              />
            </div>

            <div className="col-md-4">
              <Label text={`${translate("संचालकाचां फोटो")} :`} required />
              <FileUpload name="directorPhoto" setFieldValue={setFieldValue} />
              <ErrorMessage
                name="directorPhoto"
                component="div"
                className="text-danger small"
              />
              {values.directorPhoto && (
                <div className="mt-2">{values.directorPhoto.name}</div>
              )}
            </div>
          </div>

          <div className="d-flex justify-content-center gap-4 mt-4">
            <SaveButton
              type="button"
              text={translate("Add Director")}
              onClick={submitForm}
            />
          </div>

          <div className="table-container mt-4">
            <Table
              headers={[
                translate("आधार क्र."),
                translate("संचालकांचे नांव"),
                translate("Voter ID Card No / License No"),
                translate("मोबाईल क्र."),
                translate("ईमेल"),
                translate("लिंग"),
                translate("पत्ता"),
                translate("अर्जदाराचा प्रकार"),
                translate("संचालकांचे छायाचित्र"),
                translate("काढा"),
              ]}
              data={directorList.map((director) => ({
                aadhaar: director.ADHARNO,
                name: director.DIRCTORNAME,
                voter: director.VOTERID,
                mobile: director.MOBILENO,
                email: director.EMAIL,
                gender: director.GENDER,
                address: director.ADDRESS,
                applicantType: director.APPLITYPENAME,
                photo: director.directorImage ? (
                  <img
                    src={director.directorImage}
                    alt="Director"
                    style={{ width: 60, height: 60, objectFit: "cover" }}
                  />
                ) : (
                  "-"
                ),
                remove: (
                  <LinkButton
                    text={translate("Delete")}
                    onClick={() => handleDeleteDirector(director.localId)}
                  />
                ),
              }))}
              keyMapping={{
                [translate("आधार क्र.")]: "aadhaar",
                [translate("संचालकांचे नांव")]: "name",
                [translate("Voter ID Card No / License No")]: "voter",
                [translate("मोबाईल क्र.")]: "mobile",
                [translate("ईमेल")]: "email",
                [translate("लिंग")]: "gender",
                [translate("पत्ता")]: "address",
                [translate("अर्जदाराचा प्रकार")]: "applicantType",
                [translate("संचालकांचे छायाचित्र")]: "photo",
                [translate("काढा")]: "remove",
              }}
            />
          </div>
        </Form>
      )}
    </Formik>
  );
});

// ======================================================
// 3. DOCUMENT TAB
// ======================================================

const downloadDocumentFile = async (doc, translateFunction) => {
  try {
    if (doc?.imageBuffer) {
      const base64Clean = String(doc.imageBuffer).replace(
        /^data:[^;]+;base64,/,
        "",
      );
      const byteCharacters = atob(base64Clean);
      const byteNumbers = new Array(byteCharacters.length);

      for (let i = 0; i < byteCharacters.length; i += 1) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }

      const byteArray = new Uint8Array(byteNumbers);
      const ext = doc.fileType
        ? String(doc.fileType).replace(/^\./, "")
        : "pdf";

      const mime =
        ext.toLowerCase() === "pdf"
          ? "application/pdf"
          : "application/octet-stream";

      const blob = new Blob([byteArray], { type: mime });
      const blobUrl = window.URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `${doc.documentName || "document"}.${ext}`;

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
      return;
    }

    if (doc?.fileUrl) {
      const resolvedUrl = resolveAssetUrl(doc.fileUrl);
      const response = await fetch(resolvedUrl);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);

      const extFromUrl = String(doc.fileUrl).split(".").pop()?.split("?")[0];

      const ext =
        doc.fileType && !doc.fileType.includes("/")
          ? String(doc.fileType).replace(/^\./, "")
          : extFromUrl || "png";

      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `${doc.documentName || "document"}.${ext}`;

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
      return;
    }

    throw new Error("Document binary or URL missing.");
  } catch (error) {
    console.error("Download error:", error);
    alert(translateFunction("फाईल डाउनलोड करण्यात अडचण आली."));
  }
};

const KagadpatraJodaneTab = forwardRef(({ mode = 1 }, ref) => {
  const { translate } = useLanguage();
  const [documentList, setDocumentList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const formikRef = useRef(null);
  const blobUrlsRef = useRef(new Set());
  const pendingDocsRef = useRef(null);
  const isUpdateMode = Number(mode) === 2;

  const mergeExistingDocs = useCallback((baseList, existingRows = []) => {
    const byDocId = new Map();
    existingRows.forEach((r) => {
      const docKey = String(
        r.DOCID ?? r.docId ?? r.NUM_APPLIDOC_DOCID ?? "",
      ).trim();
      if (docKey) {
        byDocId.set(docKey, r);
      }
    });

    return baseList.map((doc, idx) => {
      const match = byDocId.get(String(doc.documentId));
      if (!match) return doc;

      const b64 = match.FILEBYTE_BASE64 ?? match.filebyte ?? null;
      const rawUrl = match.fileUrl ?? match.FILEURL ?? null;
      const resolvedUrl = rawUrl ? resolveAssetUrl(rawUrl) : null;
      const remarks =
        match.REMARKS ??
        match.remarks ??
        match.DOCDETAILS ??
        doc.docDetails ??
        "";
      const fileType =
        match.FILETYPE ?? match.FileType ?? match.filetype ?? doc.fileType;

      return {
        ...doc,
        primaryDocId:
          match.PRIMARYDOCID ??
          match.primaryDocId ??
          doc.primaryDocId ??
          idx + 1,
        fileType,
        fileUrl: resolvedUrl,
        docDetails: remarks,
        imageBuffer: b64,
        _uploadedFilePreview: b64
          ? `data:application/octet-stream;base64,${b64}`
          : resolvedUrl,
        _isExisting: Boolean(b64 || resolvedUrl),
      };
    });
  }, []);

  useEffect(() => {
    let isMounted = true;

    const fetchDocuments = async () => {
      setLoading(true);
      setError("");
      try {
        const typesResponse = await apiService.post(
          "getDocumentMasterList",
          {},
        );
        const rawTypes = Array.isArray(typesResponse?.data?.data)
          ? typesResponse.data.data
          : [];
        if (!isMounted) return;

        let baseDocs = rawTypes.map((docType, idx) => {
          const docId = docType.DOCID ?? docType.docid;
          const rawName = String(
            docType.DOCTYPENAME ?? docType.doctypename ?? "",
          ).trim();
          const translatedName = translate(rawName);
          return {
            primaryDocId: idx + 1,
            documentId: docId,
            documentName:
              translatedName && translatedName !== rawName
                ? translatedName
                : rawName,
            image: null,
            imageBuffer: null,
            fileUrl: null,
            fileType: null,
            docDetails: "",
            _uploadedFilePreview: null,
            _isExisting: false,
          };
        });

        if (pendingDocsRef.current?.length > 0) {
          baseDocs = mergeExistingDocs(baseDocs, pendingDocsRef.current);
          pendingDocsRef.current = null;
        }

        if (isMounted) {
          setDocumentList(baseDocs);
        }
      } catch (err) {
        console.error("Document fetch error:", err);
        if (isMounted) {
          setDocumentList([]);
          setError(
            translate(
              "कागदपत्र प्रकार किंवा अपलोड केलेले कागदपत्र लोड करताना त्रुटी आली.",
            ),
          );
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchDocuments();
    return () => {
      isMounted = false;
    };
  }, [translate, mergeExistingDocs]);

  useEffect(() => {
    const blobUrls = blobUrlsRef.current;
    return () => {
      blobUrls.forEach((url) => URL.revokeObjectURL(url));
      blobUrls.clear();
    };
  }, []);

const handleFileUpload = (documentId, file) => {
  if (!file) return;

  const allowedTypes = [
    "application/pdf",
    "image/jpeg",
    "image/png",
    "image/jpg",
  ];

  if (!allowedTypes.includes(file.type)) {
    alert(translate("कृपया PDF, JPG किंवा PNG फाईल निवडा."));
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    alert("Document size must be 5 MB or less.");
    return;
  }

  const previousDoc = documentList.find(
    (doc) => String(doc.documentId) === String(documentId),
  );

  if (previousDoc?._uploadedFilePreview?.startsWith("blob:")) {
    URL.revokeObjectURL(previousDoc._uploadedFilePreview);
    blobUrlsRef.current.delete(previousDoc._uploadedFilePreview);
  }

  const previewUrl = URL.createObjectURL(file);
  blobUrlsRef.current.add(previewUrl);

  setDocumentList((previous) =>
    previous.map((doc) =>
      String(doc.documentId) === String(documentId)
        ? {
            ...doc,
            image: file,
            fileType: file.type,
            fileUrl: null,
            _uploadedFilePreview: previewUrl,
            imageBuffer: null,
            _isExisting: false,
          }
        : doc,
    ),
  );
};

  const getDocumentDetails = () => {
    const currentValues = formikRef.current?.values || {};
    return documentList.map((doc, idx) => ({
      primaryDocId: doc.primaryDocId ?? idx + 1,
      DOCID: doc.documentId,
      documentId: doc.documentId,
      documentName: doc.documentName,
      DocDetails:
        currentValues[`docDetails_${doc.documentId}`] ?? doc.docDetails ?? "",
      file: doc.image || null,
      fileType: doc.fileType || null,
      fileUrl: doc.fileUrl || null,
      _uploadedFilePreview: doc._uploadedFilePreview || null,
      imageBuffer: doc.imageBuffer || null,
      isExisting: Boolean(doc._isExisting && !doc.image),
    }));
  };

  useImperativeHandle(ref, () => ({
    getDocumentDetails,
    hydrateDocuments: (rows = []) => {
      if (Array.isArray(rows) && rows.length > 0) {
        pendingDocsRef.current = rows;
        setDocumentList((prev) =>
          prev.length > 0 ? mergeExistingDocs(prev, rows) : prev,
        );
      }
    },
    validateDocuments: () => {
      const documents = getDocumentDetails();
      const uploadedAny = documents.some(
        (doc) =>
          Boolean(doc.file) || Boolean(doc.imageBuffer) || Boolean(doc.fileUrl),
      );
      return {
        isValid: uploadedAny,
        missingDocuments: uploadedAny ? [] : documents,
        documents,
      };
    },
  }));

  const tableHeaders = [
    translate("दस्तऐवजाचे नांव"),
    translate("शेरा"),
    translate("फाईल निवडा"),
  ];
  if (isUpdateMode) {
    tableHeaders.push(translate("Download"));
  }

  const tableKeyMapping = {
    [translate("दस्तऐवजाचे नांव")]: "documentName",
    [translate("शेरा")]: "docDetailsInput",
    [translate("फाईल निवडा")]: "image_file_upload",
  };
  if (isUpdateMode) {
    tableKeyMapping[translate("Download")] = "viewdocument";
  }

  return (
    <div className="container mt-4">
      <hr />
      {loading ? (
        <div>{translate("कागदपत्र प्रकार लोड करत आहे...")}</div>
      ) : error ? (
        <div className="alert alert-danger">{error}</div>
      ) : documentList.length === 0 ? (
        <div>{translate("कोणतेही कागदपत्र उपलब्ध नाही.")}</div>
      ) : (
        <Formik
          innerRef={formikRef}
          enableReinitialize
          initialValues={documentList.reduce((values, doc) => {
            values[`docDetails_${doc.documentId}`] = doc.docDetails || "";
            return values;
          }, {})}
          onSubmit={() => {}}
        >
          {() => (
            <Form>
              <Table
                headers={tableHeaders}
                data={documentList.map((doc) => {
                  const hasDownloadableFile = Boolean(
                    doc.imageBuffer || doc.fileUrl,
                  );

                  const row = {
                    ...doc,
                    docDetailsInput: (
                      <Field
                        name={`docDetails_${doc.documentId}`}
                        className="form-control"
                        maxLength={200}
                      />
                    ),
                    image_file_upload: (
                      <div>
                        <input
                          type="file"
                          className="form-control"
                          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                          onChange={(event) => {
                            handleFileUpload(
                              doc.documentId,
                              event.target.files?.[0],
                            );
                            event.target.value = "";
                          }}
                        />
                        {doc._uploadedFilePreview && (
                          <div className="mt-1">
                            <small className="d-block text-success">
                              {doc.image?.name ||
                                translate("कागदपत्र आधीच अपलोड केलेले आहे.")}
                            </small>
                            {doc.fileUrl && !doc.image && (
                              <a
                                href={doc.fileUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="small"
                              >
                                {translate("पहा")} ({doc.fileType || "file"})
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    ),
                  };

                  if (isUpdateMode) {
                    row.viewdocument = hasDownloadableFile ? (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-primary"
                        onClick={() => downloadDocumentFile(doc, translate)}
                      >
                        {translate("Download")}
                      </button>
                    ) : (
                      <span>-</span>
                    );
                  }

                  return row;
                })}
                keyMapping={tableKeyMapping}
                showCheckboxInHeader={false}
                noDataMessage={translate("कोणतेही कागदपत्र उपलब्ध नाही.")}
              />
            </Form>
          )}
        </Formik>
      )}
    </div>
  );
});

// ======================================================
// 4. ARREARS UPDATE TAB
// ======================================================

const ArrearsUpdateTab = forwardRef(
  ({ marketLicenseId: initialMarketLicenseId = "" }, ref) => {
    const { translate } = useLanguage();
    const { user } = useAuth();

    const ulbId =
      user?.ulbId ||
      user?.UlbId ||
      user?.orgId ||
      localStorage.getItem("ulbId") ||
      "";
    const [, setYearList] = useState([]);
    const [arrearsRows, setArrearsRows] = useState([]);
    const [yearLoading, setYearLoading] = useState(false);
    const [error, setError] = useState("");
    const pendingArrearsRef = useRef(null);

    const applyArrearsRows = useCallback((rows, details = []) => {
      if (!Array.isArray(details) || details.length === 0) return rows;
      const byYearId = new Map(
        details.map((d) => [
          Number(d.YEARID ?? d.NUM_ARREARS_YEARID ?? d.num_arrears_yearid),
          d,
        ]),
      );
      return rows.map((row, idx) => {
        const match = byYearId.get(row.arrearsYearId) || details[idx];
        if (!match) return row;
        const arrVal =
          match.ARREARS ??
          match.NUM_ARREARS_ARREARS ??
          match.num_arrears_arrears;
        const curVal =
          match.CURRENT ??
          match.NUM_ARREARS_CURRENT ??
          match.num_arrears_current;
        return {
          ...row,
          arrearsAmount: arrVal != null ? String(arrVal) : row.arrearsAmount,
          currentAmount: curVal != null ? String(curVal) : row.currentAmount,
        };
      });
    }, []);

    useEffect(() => {
      let active = true;

      const fetchYearList = async () => {
        setYearLoading(true);
        setError("");
        try {
          const response = await apiService.post("getArrearYears", {});
          const list = response?.data?.data || [];

          const normalizedYears = list
            .map((item) => ({
              arrearsYearId: Number(item.NUM_YEAR_ID ?? item.num_year_id),
              arrearsYearName: String(
                item.NUM_YEAR_NAME ?? item.num_year_name ?? "",
              ),
            }))
            .filter(
              (item) =>
                Number.isInteger(item.arrearsYearId) && item.arrearsYearId > 0,
            )
            .sort((a, b) => a.arrearsYearId - b.arrearsYearId);

          if (!active) return;
          setYearList(normalizedYears);

          const initialRows = normalizedYears.map((y) => ({
            ...y,
            arrearsAmount: "0",
            currentAmount: "0",
          }));

          if (pendingArrearsRef.current?.length > 0) {
            setArrearsRows(
              applyArrearsRows(initialRows, pendingArrearsRef.current),
            );
            pendingArrearsRef.current = null;
          } else {
            setArrearsRows(initialRows);
          }
        } catch (apiError) {
          console.error("getArrearYears API error:", apiError);
          if (active) {
            setYearList([]);
            setError(
              apiError?.response?.data?.message ||
                apiError?.message ||
                translate("वर्षांची यादी लोड करताना त्रुटी आली."),
            );
          }
        } finally {
          if (active) setYearLoading(false);
        }
      };

      fetchYearList();
      return () => {
        active = false;
      };
    }, [initialMarketLicenseId, ulbId, translate, applyArrearsRows]);

    const updateAmount = (index, field, value) => {
      if (
        value !== "" &&
        (!/^\d*(\.\d{0,2})?$/.test(value) ||
          Number(value) < 0 ||
          Number(value) > MAX_DECIMAL_10_2)
      ) {
        return;
      }

      setArrearsRows((currentRows) =>
        currentRows.map((row, rowIndex) =>
          rowIndex === index ? { ...row, [field]: value } : row,
        ),
      );
    };

    const getArrearsPayload = () => {
      if (arrearsRows.length === 0) {
        return {
          isValid: true,
          arrears_str: "1$0$0",
          rows: [],
        };
      }

      const invalidRow = arrearsRows.find(
        (row) =>
          row.arrearsAmount === "" ||
          row.currentAmount === "" ||
          !Number.isFinite(Number(row.arrearsAmount)) ||
          !Number.isFinite(Number(row.currentAmount)) ||
          Number(row.arrearsAmount) < 0 ||
          Number(row.currentAmount) < 0 ||
          Number(row.arrearsAmount) > MAX_DECIMAL_10_2 ||
          Number(row.currentAmount) > MAX_DECIMAL_10_2,
      );

      if (invalidRow) {
        return {
          isValid: false,
          message: translate("प्रत्येक वर्षासाठी थकबाकी आणि चालू रक्कम भरा."),
          arrears_str: "",
          rows: arrearsRows,
        };
      }

      return {
        isValid: true,
        arrears_str: arrearsRows
          .map(
            (row) =>
              `${row.arrearsYearId}$${Number(row.arrearsAmount)}$${Number(
                row.currentAmount,
              )}`,
          )
          .join("#"),
        rows: arrearsRows,
      };
    };

    useImperativeHandle(ref, () => ({
      getArrearsPayload,
      getArrearsRows: () => arrearsRows,
      hydrateArrears: (details = []) => {
        if (!Array.isArray(details) || details.length === 0) return;
        pendingArrearsRef.current = details;
        setArrearsRows((prev) => applyArrearsRows(prev, details));
      },
    }));

    return (
      <div className="mt-3">
        {error && (
          <div className="alert alert-warning" role="alert">
            {error}
          </div>
        )}

        {yearLoading && (
          <div className="text-center my-3">
            {translate("थकबाकी तपशील लोड होत आहेत...")}
          </div>
        )}

        {!yearLoading && arrearsRows.length > 0 && (
          <div className="d-flex justify-content-center">
            <div className="table-responsive" style={{ width: "50%" }}>
              <table className="table table-striped table-bordered table-hover">
                <thead style={{ backgroundColor: "#2f4050", color: "#fff" }}>
                  <tr>
                    <th>{translate("Year")}</th>
                    <th>{translate("Arrears")}</th>
                    <th>{translate("Current")}</th>
                  </tr>
                </thead>
                <tbody>
                  {arrearsRows.map((row, index) => (
                    <tr key={row.arrearsYearId}>
                      <td>
                        <select
                          className="form-control"
                          value={row.arrearsYearId}
                          disabled
                        >
                          <option value={row.arrearsYearId}>
                            {row.arrearsYearName || row.arrearsYearId}
                          </option>
                        </select>
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          max={MAX_DECIMAL_10_2}
                          step="0.01"
                          className="form-control"
                          value={row.arrearsAmount}
                          onChange={(event) =>
                            updateAmount(
                              index,
                              "arrearsAmount",
                              event.target.value,
                            )
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          max={MAX_DECIMAL_10_2}
                          step="0.01"
                          className="form-control"
                          value={row.currentAmount}
                          onChange={(event) =>
                            updateAmount(
                              index,
                              "currentAmount",
                              event.target.value,
                            )
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  },
);

// ======================================================
// 5. MAIN LICENSE ENTRY COMPONENT
// ======================================================

const extractMarketLicenseId = (rawData) => {
  const app = Array.isArray(rawData?.application)
    ? rawData.application[0]
    : rawData?.application;
  const root = Array.isArray(rawData) ? rawData[0] : rawData;

  const candidate =
    app?.NUM_MKTLICE_ID ??
    app?.num_mktlice_id ??
    app?.MKTLICE_ID ??
    app?.mktlice_id ??
    app?.mktLiceId ??
    app?.MARKETLICENSEID ??
    app?.marketLicenseId ??
    root?.NUM_MKTLICE_ID ??
    root?.num_mktlice_id ??
    root?.MKTLICE_ID ??
    root?.mktlice_id ??
    root?.mktLiceId ??
    root?.MARKETLICENSEID ??
    root?.marketLicenseId ??
    null;

  if (candidate === null || candidate === undefined || candidate === "") {
    return null;
  }
  const num = Number(candidate);
  return Number.isFinite(num) && num > 0 ? String(num) : null;
};

const FrmLicenseEntry = forwardRef(
  (
    {
      applicationId: propApplicationId = null,
      marketLicenseId: propMarketLicenseId = "",
      mode: propMode = null,
      onSubmit,
    },
    ref,
  ) => {
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const { translate } = useLanguage();
    const { user } = useAuth();

    const navigate = useNavigate();

    const mode =
      searchParams.get("mode") ?? location.state?.mode ?? propMode ?? 1;
    const applicationId =
      searchParams.get("applicationId") ??
      searchParams.get("AppliList_AppId") ??
      location.state?.applicationId ??
      propApplicationId ??
      null;
    const marketLicenseId =
      searchParams.get("marketLicenseId") ??
      location.state?.marketLicenseId ??
      propMarketLicenseId ??
      "";

    const [resolvedMarketLicenseId, setResolvedMarketLicenseId] = useState(
      marketLicenseId || "",
    );

    useEffect(() => {
      if (marketLicenseId) {
        setResolvedMarketLicenseId(String(marketLicenseId));
      }
    }, [marketLicenseId]);

    const ulbId =
      user?.ulbId ||
      user?.UlbId ||
      user?.orgId ||
      localStorage.getItem("ulbId") ||
      "";
    const [key, setKey] = useState("prathmikMahiti");
    const [submitting, setSubmitting] = useState(false);
    const [loadingAutofill, setLoadingAutofill] = useState(false);

    const primaryTabRef = useRef(null);
    const directorTabRef = useRef(null);
    const documentTabRef = useRef(null);
    const arrearsTabRef = useRef(null);

    const applyPayloadToSecondaryTabs = useCallback((payload) => {
      if (!payload) return;
      if (Array.isArray(payload.directors) && payload.directors.length > 0) {
        directorTabRef.current?.hydrateDirectors?.(payload.directors);
      }
      if (Array.isArray(payload.documents) && payload.documents.length > 0) {
        documentTabRef.current?.hydrateDocuments?.(payload.documents);
      }
      if (Array.isArray(payload.arrears) && payload.arrears.length > 0) {
        arrearsTabRef.current?.hydrateArrears?.(payload.arrears);
      }
    }, []);

    useEffect(() => {
      if (Number(mode) !== 2 || !applicationId || !ulbId) {
        return;
      }

      let active = true;
      const loadExistingApplication = async () => {
        setLoadingAutofill(true);
        try {
          const mktIdForQuery = marketLicenseId;
          const body = {
            AppliList_AppId: Number(applicationId),
            applicationId: Number(applicationId),
            marketLicenseId: mktIdForQuery ? Number(mktIdForQuery) : null,
            OrgId: Number(ulbId),
            ulbId: Number(ulbId),
            orgId: Number(ulbId),
          };

          let res;
          try {
            res = await apiService.post("getLicenseAutofillDetails", body);
          } catch (primaryErr) {
            if (primaryErr?.response?.status === 404 && mktIdForQuery) {
              res = await apiService.post("fetchApplicationDetails", {
                appliId: Number(applicationId),
                marketLicenseId: Number(mktIdForQuery),
                orgId: Number(ulbId),
              });
            } else {
              throw primaryErr;
            }
          }

          const rawData = res?.data?.data ?? res?.data;

          const autofillMktLiceId = extractMarketLicenseId(rawData);
          if (autofillMktLiceId && active) {
            setResolvedMarketLicenseId(autofillMktLiceId);
          }
          const payload = rawData?.application
            ? rawData
            : Array.isArray(rawData) && rawData.length > 0
              ? { application: rawData[0] }
              : rawData && typeof rawData === "object"
                ? { application: rawData }
                : null;

          if (!active || !payload?.application) return;

          await primaryTabRef.current?.hydrateFromApplication?.(payload);
          applyPayloadToSecondaryTabs(payload);
        } catch (err) {
          console.error("Autofill error:", err);
         alert(
  err?.response?.data?.message ||
    "Unable to load application details."
);
        } finally {
          if (active) setLoadingAutofill(false);
        }
      };

      loadExistingApplication();
      return () => {
        active = false;
      };
    }, [
      mode,
      applicationId,
      marketLicenseId,
      ulbId,
      applyPayloadToSecondaryTabs,
    ]);


const handleSubmitAll = async () => {
  if (submitting) return;

  const getApiMessage = (payloadObj) => {
    if (typeof payloadObj === "string") {
      return payloadObj.trim();
    }

    const dbText =
      payloadObj?.dbError?.VAR_ERROR_ERRORTEXT ||
      payloadObj?.dbError?.VAR_ERRORLOG_ERRMSG ||
      "";

    const mainMsg =
      payloadObj?.message ||
      payloadObj?.OUT_ERRORMSG ||
      payloadObj?.error ||
      "";

    return [mainMsg, dbText].filter(Boolean).join(" - ");
  };

  const formatErrorOutput = (payloadObj, httpStatus) => {
    const code =
      payloadObj?.errCode ??
      payloadObj?.errorCode ??
      payloadObj?.OUT_ERRORCODE ??
      httpStatus ??
      "";

    const msg = getApiMessage(payloadObj);

    if (code !== "" && code !== null && code !== undefined && msg) {
      return `[${code}] ${msg}`;
    }

    if (code !== "" && code !== null && code !== undefined) {
      return `[${code}]`;
    }

    return msg;
  };

  const primaryErrors = (await primaryTabRef.current?.validate?.()) || {};
  const primaryValues = primaryTabRef.current?.getValues?.() || {};

  const directorDetails =
    directorTabRef.current?.getDirectorDetails?.() || [];

  const documentValidation =
    documentTabRef.current?.validateDocuments?.() || {
      isValid: false,
      missingDocuments: [],
      documents: [],
    };

  const arrearsResult = arrearsTabRef.current?.getArrearsPayload?.() || {
    isValid: true,
    arrears_str: "1$0$0",
    rows: [],
  };

  if (Object.keys(primaryErrors).length > 0) {
    const firstErrorMessage = Object.values(primaryErrors)[0];
    alert(firstErrorMessage);
    setKey("prathmikMahiti");
    return;
  }

  const tradeList = Array.isArray(primaryValues.tradeRateList)
    ? primaryValues.tradeRateList
    : [];

  if (tradeList.length === 0) {
    alert(
      translate(
        "कृपया किमान एक व्यवसाय निवडा आणि 'Add To List' वर क्लिक करा.",
      ),
    );
    setKey("prathmikMahiti");
    return;
  }

  const validTradeIdSet = new Set(
    (primaryValues.tradeOptions || []).map((opt) =>
      String(opt.value).trim(),
    ),
  );

  const validSelectedTradeIds = Array.from(
    new Set(
      (primaryValues.selectedTradeIds || [])
        .map((id) => String(id).trim())
        .filter((id) => validTradeIdSet.has(id)),
    ),
  );

  if (validTradeIdSet.size > 0 && validSelectedTradeIds.length === 0) {
    alert("Please Select At Least One Valid Trade");
    setKey("prathmikMahiti");
    return;
  }

  if (directorDetails.length === 0) {
    alert(
      translate(
        "कृपया संचालकांची माहिती भरून 'Add Director' वर क्लिक करा.",
      ),
    );
    setKey("sanchalakMahiti");
    return;
  }

  if (!documentValidation.isValid) {
    alert(translate("कृपया किमान एक कागदपत्र अपलोड करा."));
    setKey("kagadpatraJodane");
    return;
  }

  if (!arrearsResult.isValid) {
    alert(arrearsResult.message);
    setKey("arrearsUpdate");
    return;
  }

  try {
    setSubmitting(true);

    const isUpdate = Number(mode) === 2 && Boolean(applicationId);

    const resolvedUserId = String(
      user?.userId ||
        user?.userid ||
        user?.userID ||
        localStorage.getItem("userId") ||
        "",
    ).trim();

    if (!resolvedUserId) {
      alert("User session expired. Please login again.");
      return;
    }

    const resolvedOrgId = Number(ulbId) || 0;
    const effectiveMktLiceId = resolvedMarketLicenseId || marketLicenseId;

    const numericMktLiceId =
      effectiveMktLiceId !== "" &&
      effectiveMktLiceId !== null &&
      effectiveMktLiceId !== undefined &&
      Number.isFinite(Number(effectiveMktLiceId)) &&
      Number(effectiveMktLiceId) > 0
        ? Number(effectiveMktLiceId)
        : null;

    // 1. Collect director photo files for multipart/form-data upload
    const directorPhotoUploads = [];

    for (let idx = 0; idx < directorDetails.length; idx += 1) {
      const d = directorDetails[idx];

      if (d._photoFile) {
        const targetDirectorId = isUpdate
          ? Number(d.DIRECTORID) || idx + 1
          : idx + 1;

        directorPhotoUploads.push({
          directorId: targetDirectorId,
          name: d.DIRCTORNAME || `Director ${targetDirectorId}`,
          file: d._photoFile,
        });
      }
    }

    // 2. Build delimited strings for aomk_licenseentry_ins
    const tradeStr = validSelectedTradeIds
      .map((id) => sanitizeDelim(id, ""))
      .filter((id) => id !== "" && validTradeIdSet.has(id))
      .join("#");

    if (!tradeStr) {
      alert("No valid trade IDs found for submission.");
      setKey("prathmikMahiti");
      return;
    }

    const tradeTypeStr = tradeList
      .map((item) => {
        const typeId = sanitizeDelim(item.tradeTypeId, "");
        const rate = Number(item.rate);
        return `${typeId}$${Number.isFinite(rate) ? rate : 0}`;
      })
      .join("#");

    const directorStr = directorDetails
      .map((item, idx) => {
        const dirId = idx + 1;
        const name = sanitizeDelim(item.DIRCTORNAME, ".");
        const voterId = sanitizeDelim(item.VOTERID, ".");
        const address = sanitizeDelim(item.ADDRESS, ".");
        const mobile =
          Number(String(item.MOBILENO || "").replace(/\D/g, "")) || 0;
        const email = sanitizeDelim(item.EMAIL, ".");
        const gender = sanitizeDelim(item.GENDER, "O");
        const appliType = Number(item.APPLITYPEID) || 0;
        const idNumber =
          Number(String(item.ADHARNO || "").replace(/\D/g, "")) || 0;

        const fields = isUpdate
          ? [
              dirId,
              name,
              address,
              mobile,
              email,
              gender,
              appliType,
              idNumber,
            ]
          : [
              dirId,
              name,
              voterId,
              address,
              mobile,
              email,
              gender,
              appliType,
              idNumber,
            ];

        return fields.join("$");
      })
      .join("#");

    const licenseYears = calculateLicenseYears(
      primaryValues.fromDate,
      primaryValues.toDate,
    );

    const hasExplicitArrears =
      primaryValues.ArrearsAmount !== "" &&
      primaryValues.ArrearsAmount !== undefined &&
      primaryValues.ArrearsAmount !== null;

    const totalArrearsAmount = hasExplicitArrears
      ? Number(primaryValues.ArrearsAmount) || 0
      : (arrearsResult.rows || []).reduce(
          (total, row) =>
            total +
            (Number(row.arrearsAmount) || 0) +
            (Number(row.currentAmount) || 0),
          0,
        );

    const fromDateFormatted = formatOracleDate(primaryValues.fromDate);
    const toDateFormatted = formatOracleDate(primaryValues.toDate);
    const arrearsStr = arrearsResult.arrears_str || "1$0$0";

    const submitPayload = {
      In_UserId: resolvedUserId,
      In_Appid: isUpdate ? Number(applicationId) : 0,
      In_AppliNo: isUpdate
        ? primaryValues.applicationNo || `MK${applicationId}`
        : "0",
      In_Mode: isUpdate ? 2 : 1,
      In_OldLicencNo: sanitizeDelim(primaryValues.licenseNo, ""),
      In_ShopName: String(primaryValues.EngShopName || "").trim(),
      In_PANNo: String(primaryValues.PanCard || "")
        .trim()
        .toUpperCase(),
      In_ContactNo:
        Number(String(primaryValues.ContactNo || "").replace(/\D/g, "")) ||
        0,
      In_Email: String(primaryValues.Email || "").trim(),
      In_Address: String(primaryValues.ShopAddress || "").trim(),
      In_ZoneId: Number(primaryValues.ZoneNo) || 0,
      In_WardId: Number(primaryValues.WardNo) || 0,
      In_IsProd: yesNoToYN(primaryValues.isItemManufactured),
      In_OwnSpace: yesNoToYN(primaryValues.isOwnBrandBusinessNo),
      In_Agrmentwith: sanitizeDelim(primaryValues.AggrementType, ""),
      In_Area: Number(primaryValues.UsedArea) || 0,
      In_IsCorpNOC: yesNoToYN(primaryValues.NoObjectionCertificate),
      In_BusStartYr: Number(primaryValues.YearOfCommencement) || 0,
      In_ShopActNo: sanitizeDelim(primaryValues.FormNo, ""),
      In_foodlicno: sanitizeDelim(primaryValues.NondaniFormNo, ""),
      In_LicDays: Number(licenseYears) || 0,
      In_Applitrade_Str: tradeStr,
      In_Applitradetype_Str: tradeTypeStr,
      In_Applidirector_Str: directorStr,
      In_Source: "DEPT",
      In_ShopNameMar: sanitizeDelim(primaryValues.MarShopName, ""),
      In_PlaceOwnerName: sanitizeDelim(primaryValues.OwnerName, ""),
      In_PlaceOwnerAddress: sanitizeDelim(primaryValues.OwnerAddress, ""),
      In_FromDate: fromDateFormatted,
      In_ToDate: toDateFormatted,
      in_amount: Number(primaryValues.amount) || 0,
      in_MktLice_id: isUpdate ? numericMktLiceId : null,
      In_OrgId: resolvedOrgId,
      in_ipaddr: "",
      in_licensetypeid: Number(primaryValues.licenseTypeId) || 1,
      in_Arrears_str: arrearsStr,
      In_arrAmount: totalArrearsAmount,
    };

    // 3. Submit main form via aomk_licenseentry_ins
    const response = await apiService.post(
      "aomk_licenseentry_ins",
      submitPayload,
    );

    const result = response?.data || {};

    const isFormSuccess =
      result?.success === true &&
      (result?.errCode === undefined ||
        result?.errCode === null ||
        Number(result?.errCode) === 9999);

    if (isFormSuccess) {
      const outAppId = Number(
        result?.appId ?? result?.OUT_APPID ?? applicationId ?? 0,
      );

      const outAppliNo = String(
        result?.appliNo ??
          result?.OUT_APPLINO ??
          primaryValues.applicationNo ??
          "",
      ).trim();

      // 4. Upload director photos via multipart/form-data to updateDirectorPhoto
      if (outAppId > 0 && directorPhotoUploads.length > 0) {
        for (const item of directorPhotoUploads) {
          const formData = new FormData();
          formData.append("directorid", String(item.directorId));
          formData.append("appid", String(outAppId));
          formData.append("imagedata", item.file);

          try {
            const uploadResponse = await apiService.post(
              "updateDirectorPhoto",
              formData,
              {
                headers: { "Content-Type": "multipart/form-data" },
              },
            );

            if (uploadResponse?.data?.success) {
              console.log(`Photo uploaded for ${item.name}`);
            } else {
              console.error(
                `Director photo upload failed for ${item.name}:`,
                uploadResponse?.data?.message,
              );
            }
          } catch (photoErr) {
            console.error(
              `Director photo upload error for ${item.name}:`,
              photoErr,
            );
          }
        }
      }

      const apiSuccessMsg =
        getApiMessage(result) || "Application Submitted Successfully";

      const detailsText = [
        outAppId > 0 ? `Application ID: ${outAppId}` : "",
        outAppliNo ? `Application No: ${outAppliNo}` : "",
      ]
        .filter(Boolean)
        .join(" | ");

      alert(
        detailsText
          ? `${apiSuccessMsg} (${detailsText})`
          : apiSuccessMsg,
      );

      if (typeof onSubmit === "function") {
        onSubmit(result);
      }

      navigate("/Transaction/FrmLicenseEntryList.aspx", { replace: true });
    } else {
      alert(formatErrorOutput(result, response?.status));
    }
  } catch (error) {
    console.error("License API Error:", error);

    const status = error?.response?.status;
    const apiData = error?.response?.data;

    alert(formatErrorOutput(apiData, status));
  } finally {
    setSubmitting(false);
  }
};


    useImperativeHandle(ref, () => ({
      submitAll: handleSubmitAll,
      getDocumentDetails: () =>
        documentTabRef.current?.getDocumentDetails?.() || [],
      validateDocuments: () =>
        documentTabRef.current?.validateDocuments?.() || {
          isValid: false,
          missingDocuments: [],
          documents: [],
        },
      getArrearsPayload: () =>
        arrearsTabRef.current?.getArrearsPayload?.() || {
          isValid: false,
          arrears_str: "",
          rows: [],
        },
    }));

    return (
      <div>
        <Header />
        <Navbar />

        <Container className="mt-4">
          <HeaderLabel
            className="headerlabel mt-4"
            text={translate("परवाना प्रवेश")}
          />

          <hr />

          {loadingAutofill && (
            <div className="alert alert-info">
              {translate("तपशील लोड होत आहेत...")}
            </div>
          )}

          <Tab.Container
            id="license-entry-tabs"
            activeKey={key}
            onSelect={(selectedKey) => {
              if (selectedKey) setKey(selectedKey);
            }}
          >
            <Nav variant="tabs">
              <Nav.Item>
                <Nav.Link eventKey="prathmikMahiti">
                  {translate("प्राथमिक माहिती")}
                </Nav.Link>
              </Nav.Item>

              <Nav.Item>
                <Nav.Link eventKey="sanchalakMahiti">
                  {translate("संचालक माहिती")}
                </Nav.Link>
              </Nav.Item>

              <Nav.Item>
                <Nav.Link eventKey="kagadpatraJodane">
                  {translate("कागदपत्र जोडणे")}
                </Nav.Link>
              </Nav.Item>

              <Nav.Item>
                <Nav.Link eventKey="arrearsUpdate">Arrears Update</Nav.Link>
              </Nav.Item>
            </Nav>

            <Tab.Content className="mt-3">
              <Tab.Pane eventKey="prathmikMahiti" unmountOnExit={false}>
                <PrathmikMahitiTab
                  ref={primaryTabRef}
                  mode={mode}
                  onHydrateSecondary={applyPayloadToSecondaryTabs}
                />
              </Tab.Pane>

              <Tab.Pane eventKey="sanchalakMahiti" unmountOnExit={false}>
                <SanchalakMahitiTab ref={directorTabRef} />
              </Tab.Pane>

              <Tab.Pane eventKey="kagadpatraJodane" unmountOnExit={false}>
                <KagadpatraJodaneTab ref={documentTabRef} mode={mode} />
              </Tab.Pane>

              <Tab.Pane eventKey="arrearsUpdate" unmountOnExit={false}>
                <ArrearsUpdateTab
                  ref={arrearsTabRef}
                  marketLicenseId={resolvedMarketLicenseId || marketLicenseId}
                />
              </Tab.Pane>
            </Tab.Content>
          </Tab.Container>

          <div className="d-flex justify-content-center gap-3 mt-5 mb-4">
            <SaveButton
              type="button"
              text={
                submitting
                  ? translate("जतन होत आहे...")
                  : translate("संपूर्ण अर्ज जतन करा")
              }
              onClick={handleSubmitAll}
              disabled={submitting}
            />
          </div>
        </Container>
      </div>
    );
  },
);

export default FrmLicenseEntry;
