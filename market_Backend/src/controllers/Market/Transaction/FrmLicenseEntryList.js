const oracledb = require("oracledb");
const { getConnection } = require("../../../config/database");



const blobToBase64 = async (lob, mimePrefix = "") => {
  if (!lob) return null;
  if (Buffer.isBuffer(lob)) {
    return `${mimePrefix}${lob.toString("base64")}`;
  }
  if (typeof lob.getData === "function") {
    const data = await lob.getData();
    if (!data) return null;
    const buf = Buffer.isBuffer(data) ? data : Buffer.from(data);
    return `${mimePrefix}${buf.toString("base64")}`;
  }
  return null;
};

const runQuery = async (sql, binds = {}) => {
  let connection;
  try {
    connection = await getConnection();
    const res = await connection.execute(sql, binds, {
      outFormat: oracledb.OUT_FORMAT_OBJECT,
    });
    return res.rows || [];
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (err) {
        console.error("Oracle connection close error:", err);
      }
    }
  }
};

// 1. Page_Load & Dropdowns
const getApplicantTypes = async (req, res) => {
  try {
    const orgId = parsePositiveInt(req.body?.orgId ?? req.body?.ulbId ?? req.body?.org_id);
    if (!orgId) {
      return res.status(400).json({ success: false, message: "Valid orgId is required.", data: [] });
    }
    const sql = `
      SELECT var_applitype_name, num_applitype_id
      FROM aomk_applitype_mas
      WHERE num_applitype_ulbid = :orgId
        AND var_applitype_flag = 'Y'
    `;
    const data = await runQuery(sql, { orgId });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message, data: [] });
  }
};

const getWardsByOrg = async (req, res) => {
  try {
    const orgId = parsePositiveInt(req.body?.orgId ?? req.body?.ulbId ?? req.body?.org_id);
    if (!orgId) {
      return res.status(400).json({ success: false, message: "Valid orgId is required.", data: [] });
    }
    const sql = `
      SELECT DISTINCT wardname, wardid
      FROM prop.vw_zonemas
      WHERE ulbid = :orgId
    `;
    const data = await runQuery(sql, { orgId });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message, data: [] });
  }
};

const getZonesByWard = async (req, res) => {
  try {
    const orgId = parsePositiveInt(req.body?.orgId ?? req.body?.ulbId ?? req.body?.org_id);
    const wardId = parsePositiveInt(req.body?.wardId ?? req.body?.ward_id);
    if (!orgId || !wardId) {
      return res.status(400).json({ success: false, message: "Valid orgId and wardId are required.", data: [] });
    }
    const sql = `
      SELECT DISTINCT zonename, zoneid
      FROM prop.vw_zonemas
      WHERE wardid = :wardId
        AND ulbid = :orgId
    `;
    const data = await runQuery(sql, { wardId, orgId });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message, data: [] });
  }
};

const getLicenseTypes = async (req, res) => {
  try {
    const sql = `
      SELECT var_licensetype_name, num_licensetype_id
      FROM aomk_licensetype_mas
    `;
    const data = await runQuery(sql);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message, data: [] });
  }
};

const getTradeCategoriesForm = async (req, res) => {
  try {
    const orgId = parsePositiveInt(req.body?.orgId ?? req.body?.ulbId ?? req.body?.org_id);
    if (!orgId) {
      return res.status(400).json({ success: false, message: "Valid orgId is required.", data: [] });
    }
    const sql = `
      SELECT var_tradecategory_name, num_tradecategory_id
      FROM aomk_TradeCategory_mas
      WHERE var_tradecategory_flag = 'Y'
        AND num_tradecategory_ulbid = :orgId
    `;
    const data = await runQuery(sql, { orgId });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message, data: [] });
  }
};

const getTradeTypesByCategory = async (req, res) => {
  try {
    const orgId = parsePositiveInt(req.body?.orgId ?? req.body?.ulbId ?? req.body?.org_id);
    const tradeCategoryId = parsePositiveInt(req.body?.tradeCategoryId ?? req.body?.trade_category_id);
    if (!orgId || !tradeCategoryId) {
      return res.status(400).json({ success: false, message: "Valid orgId and tradeCategoryId are required.", data: [] });
    }
    const sql = `
      SELECT num_rate_tradetypename, num_rate_id
      FROM aomk_rate_mas
      INNER JOIN aomk_tradetype_mas
        ON num_rate_tradetypeid = num_tradetype_id
       AND num_rate_ulbid = aomk_tradetype_ulbid
      WHERE var_tradetype_flag = 'Y'
        AND aomk_tradetype_tradecategoryid = :tradeCategoryId
        AND num_rate_ulbid = :orgId
    `;
    const data = await runQuery(sql, { tradeCategoryId, orgId });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message, data: [] });
  }
};

const getTradeTypeRate = async (req, res) => {
  try {
    const orgId = parsePositiveInt(req.body?.orgId ?? req.body?.ulbId ?? req.body?.org_id);
    const tradeTypeId = parsePositiveInt(req.body?.tradeTypeId ?? req.body?.trade_type_id);
    const tradeCategoryId = parsePositiveInt(req.body?.tradeCategoryId ?? req.body?.trade_category_id);
    if (!orgId || !tradeTypeId || !tradeCategoryId) {
      return res.status(400).json({
        success: false,
        message: "Valid orgId, tradeTypeId, and tradeCategoryId are required.",
        data: [],
      });
    }
    const sql = `
      SELECT num_rate_rate
      FROM aomk_rate_mas
      INNER JOIN aomk_tradetype_mas
        ON num_tradetype_id = num_rate_tradetypeid
       AND aomk_tradetype_ulbid = num_rate_ulbid
      INNER JOIN aomk_tradecategory_mas
        ON num_tradecategory_id = aomk_tradetype_tradecategoryid
       AND num_tradecategory_ulbid = num_rate_ulbid
      WHERE num_rate_ulbid = :orgId
        AND num_rate_id = :tradeTypeId
        AND num_tradecategory_id = :tradeCategoryId
    `;
    const data = await runQuery(sql, { orgId, tradeTypeId, tradeCategoryId });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message, data: [] });
  }
};

const bindTradeTypeGrid = async (req, res) => {
  try {
    const orgId = parsePositiveInt(req.body?.orgId ?? req.body?.ulbId ?? req.body?.org_id);
    const tradeCategoryId = parsePositiveInt(req.body?.tradeCategoryId ?? req.body?.trade_category_id);
    const tradeTypeId = parsePositiveInt(req.body?.tradeTypeId ?? req.body?.trade_type_id);
    if (!orgId || !tradeCategoryId || !tradeTypeId) {
      return res.status(400).json({
        success: false,
        message: "Valid orgId, tradeCategoryId, and tradeTypeId are required.",
        data: [],
      });
    }
    const sql = `
      SELECT num_rate_tradetypename AS tradetype,
             num_rate_id AS tradetypeid,
             0 AS "Rate",
             'N' AS flag
      FROM aomk_tradetype_mas
      INNER JOIN aomk_tradecategory_mas
        ON aomk_tradetype_tradecategoryid = num_tradecategory_id
       AND aomk_tradetype_ulbid = num_tradecategory_ulbid
      INNER JOIN aomk_rate_mas
        ON num_rate_tradetypeid = num_tradetype_id
       AND num_rate_ulbid = aomk_tradetype_ulbid
      WHERE var_tradetype_flag = 'Y'
        AND aomk_tradetype_ulbid = :orgId
        AND num_tradecategory_id = :tradeCategoryId
        AND num_tradetype_id = :tradeTypeId
    `;
    const data = await runQuery(sql, { orgId, tradeCategoryId, tradeTypeId });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message, data: [] });
  }
};

// 2. GetDetails & Arrears Years
const getArrearYears = async (req, res) => {
  try {
    const sql = `SELECT num_year_name, num_year_id FROM aomk_year_def`;
    const data = await runQuery(sql);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message, data: [] });
  }
};

// 3. BindTradeDtls
const getTradeDetails = async (req, res) => {
  try {
    const orgId = parsePositiveInt(req.body?.orgId ?? req.body?.ulbId ?? req.body?.org_id);
    if (!orgId) {
      return res.status(400).json({ success: false, message: "Valid orgId is required.", data: [] });
    }
    const sql = `
      SELECT num_trade_id AS tradeid, var_trade_name AS tradename
      FROM aomk_trade_mas
      WHERE var_trade_flag = 'Y'
        AND num_trade_ulbid = :orgId
    `;
    const data = await runQuery(sql, { orgId });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message, data: [] });
  }
};

// 4. BindDocumentDetails
const getDocumentMasterList = async (req, res) => {
  try {
    const sql = `SELECT docid, doctypename FROM view_document_mas ORDER BY doctypename`;
    const data = await runQuery(sql);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message, data: [] });
  }
};

// 5. GetTradTypesRates
const getTradeTypeRatesByIds = async (req, res) => {
  try {
    const orgId = parsePositiveInt(req.body?.orgId ?? req.body?.ulbId ?? req.body?.org_id);
    const tradeTypeIds = Array.isArray(req.body?.tradeTypeIds)
      ? req.body.tradeTypeIds.map((x) => parsePositiveInt(x)).filter(Boolean)
      : String(req.body?.tradeTypeIds || "")
          .split(",")
          .map((x) => parsePositiveInt(x.trim()))
          .filter(Boolean);

    const accYearDate = req.body?.accYearDate || req.body?.fromDate;
    if (!orgId || tradeTypeIds.length === 0 || !accYearDate) {
      return res.status(400).json({
        success: false,
        message: "Valid orgId, tradeTypeIds, and accYearDate are required.",
        data: [],
      });
    }

    const binds = { orgId, accYearDate: String(accYearDate).trim() };
    const inPlaceholders = tradeTypeIds.map((id, idx) => {
      const key = `id_${idx}`;
      binds[key] = id;
      return `:${key}`;
    });

    const sql = `
      SELECT num_rate_id, SUM(num_rate_rate) AS tradType_rate
      FROM aomk_rate_mas
      WHERE num_rate_id IN (${inPlaceholders.join(", ")})
        AND (TRUNC(dat_rate_fromdate) >= :accYearDate OR dat_rate_todate IS NULL)
        AND num_rate_ulbid = :orgId
      GROUP BY num_rate_id
    `;
    const data = await runQuery(sql, binds);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message, data: [] });
  }
};

// 6. FetchApplicationDetails (Mode 2 - Edit existing application)
const fetchApplicationDetails = async (req, res) => {
  let connection;
  try {
    const appliId = parsePositiveInt(req.body?.appliId ?? req.body?.AppliList_AppId);
    const marketLicenseId = parsePositiveInt(req.body?.marketLicenseId ?? req.body?.MarketLicenseID);
    const orgId = parsePositiveInt(req.body?.orgId ?? req.body?.ulbId ?? req.body?.org_id);

    if (!appliId || !marketLicenseId || !orgId) {
      return res.status(400).json({
        success: false,
        message: "Valid appliId, marketLicenseId, and orgId are required.",
      });
    }

    connection = await getConnection();
    const opts = { outFormat: oracledb.OUT_FORMAT_OBJECT };

    const appliRows = (
      await connection.execute(
        `SELECT var_appli_applino, var_appli_applidt, var_appli_oldlicencno,
                var_mktlice_shopname AS var_appli_shopname, var_mktlice_panno AS var_appli_panno,
                num_appli_contactno, var_mktlice_email AS var_appli_email,
                var_mktlice_address AS var_appli_address, num_appli_zoneid, num_appli_wardid,
                var_mktlice_isprod AS var_appli_isprod, var_mktlice_ownspace AS var_appli_ownspace,
                var_mktlice_agrmentwith AS var_appli_agrmentwith, num_appli_area,
                var_mktlice_iscorpnoc AS var_appli_iscorpnoc, num_mktlice_busstartyr AS var_appli_busstartyr,
                var_mktlice_shopactno AS var_appli_shopactno, var_mktlice_foodlicno AS var_appli_foodlicno,
                num_mktlice_licdays AS var_appli_licdays, var_appli_shopnamemar,
                var_appli_placeownername, var_appli_placeowneraddress,
                dat_appli_fromdt, dat_appli_todt, NVL(num_appli_amount, 0) AS amount,
                var_mktlice_licenceno, num_appli_licensetypeid, NVL(num_mktlice_arreasamt, 0) AS arreasamt,
                num_mktlice_id, num_appli_id
         FROM aomk_mktlice_mas
         INNER JOIN aomk_appli_mas ON num_mktlice_appliid = num_appli_id
         WHERE num_appli_id = :appliId
           AND num_mktlice_id = :marketLicenseId
           AND num_mktlice_ulbid = :orgId`,
        { appliId, marketLicenseId, orgId },
        opts
      )
    ).rows || [];

    const tradeTypes = (
      await connection.execute(
        `SELECT d.num_applitradetype_id, d.num_applitradetype_appliid, d.num_applitradetype_trdtypid,
                NVL(d.num_applitrade_traderate, 0) AS "Rate",
                r.num_rate_tradetypename AS tradetype,
                r.num_rate_id AS tradetypeid,
                t.aomk_tradetype_tradecategoryid AS "TRADECATEGORYID",
                c.var_tradecategory_name AS "TRADECATEGORYNAME"
         FROM aomk_applitradetyp_det d
         INNER JOIN aomk_rate_mas r
           ON r.num_rate_id = d.num_applitradetype_trdtypid
          AND r.num_rate_ulbid = d.num_applitradetyp_ulbid
         LEFT JOIN aomk_tradetype_mas t
           ON t.num_tradetype_id = r.num_rate_tradetypeid
          AND t.aomk_tradetype_ulbid = r.num_rate_ulbid
         LEFT JOIN aomk_tradecategory_mas c
           ON c.num_tradecategory_id = t.aomk_tradetype_tradecategoryid
          AND c.num_tradecategory_ulbid = r.num_rate_ulbid
         WHERE d.num_applitradetype_appliid = :appliId
           AND d.num_applitradetyp_ulbid = :orgId`,
        { appliId, orgId },
        opts
      )
    ).rows || [];

    const trades = (
      await connection.execute(
        `SELECT num_applitrade_id, num_applitrade_appliid, num_applitrade_tradeid
         FROM aomk_applitrade_det
         WHERE num_applitrade_appliid = :appliId`,
        { appliId },
        opts
      )
    ).rows || [];

    const rawDirectors = (
      await connection.execute(
        `SELECT num_applidirector_id AS "directorId",
                num_applidirector_aadhaarno AS "adharno",
                var_applidirector_name AS "dirctorname",
                num_applidirector_mobileno AS "mobileno",
                var_applidirector_emailid AS "email",
                var_applidirector_gender AS "gender",
                var_applidirector_address AS "address",
                num_applidirector_applitype AS "applitypeid",
                var_applitype_name AS "applitypename",
                blo_applitype_photo AS "imgDirectorImage",
                Var_AppliDirector_VoterId AS "VoterId"
         FROM market.aomk_applidirector_det
         INNER JOIN market.aomk_applitype_mas
           ON num_applitype_id = num_applidirector_applitype
         WHERE num_applidirector_appliid = :appliId`,
        { appliId },
        opts
      )
    ).rows || [];

    const directors = await Promise.all(
      rawDirectors.map(async (d) => ({
        ...d,
        imgDirectorImage: await blobToBase64(d.imgDirectorImage, "data:image/jpg;base64,"),
      }))
    );

    const rawDocs = (
      await connection.execute(
        `SELECT docid AS "primaryDocId",
                num_applidoc_appliid AS "AppliId",
                docid AS "docId",
                var_applidoc_doctype AS "FileType",
                blo_applidoc_image AS "filebyte",
                doctypename
         FROM view_document_mas
         LEFT JOIN aomk_applidoc_det
           ON docid = num_applidoc_docid
          AND num_applidoc_appliid = :appliId`,
        { appliId },
        opts
      )
    ).rows || [];

    const documents = await Promise.all(
      rawDocs.map(async (doc) => ({
        ...doc,
        filebyte: await blobToBase64(doc.filebyte),
      }))
    );

    const arrears = (
      await connection.execute(
        `SELECT num_arrears_yearid, num_arrears_arrears, num_arrears_current
         FROM aomk_arrears_det
         WHERE num_arrears_licenceid = :marketLicenseId
           AND num_arrears_ulbid = :orgId`,
        { marketLicenseId, orgId },
        opts
      )
    ).rows || [];

    return res.status(200).json({
      success: true,
      data: {
        application: appliRows[0] || null,
        tradeTypes,
        trades,
        directors,
        documents,
        arrears,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (err) {
        console.error("Oracle connection close error:", err);
      }
    }
  }
};

// 7. FetchExiatingLicDetails (Lookup by Old License No)
const fetchExistingLicenseDetails = async (req, res) => {
  let connection;
  try {
    const oldLicencNo = String(req.body?.oldLicencNo ?? req.body?.Oldlicencno ?? "").trim();
    const orgId = parsePositiveInt(req.body?.orgId ?? req.body?.ulbId ?? req.body?.org_id);

    if (!oldLicencNo || !orgId) {
      return res.status(400).json({
        success: false,
        message: "Valid oldLicencNo and orgId are required.",
      });
    }

    connection = await getConnection();
    const opts = { outFormat: oracledb.OUT_FORMAT_OBJECT };

    const appliRows = (
      await connection.execute(
        `SELECT num_appli_id, var_appli_applino, var_appli_applidt, var_appli_oldlicencno,
                var_appli_shopname, var_appli_panno, num_appli_contactno, var_appli_email,
                var_appli_address, num_appli_zoneid, num_appli_wardid, var_appli_isprod,
                var_appli_ownspace, var_appli_agrmentwith, num_appli_area, var_appli_iscorpnoc,
                num_appli_busstartyr, var_appli_shopactno, var_appli_foodlicno, num_appli_licdays,
                var_appli_shopnamemar, var_appli_placeownername, var_appli_placeowneraddress,
                dat_appli_fromdt, dat_appli_todt, NVL(num_appli_amount, 0) AS amount,
                num_appli_licensetypeid, num_appli_TradeCategoryid, num_appli_TradeTypeid
         FROM aomk_appli_mas
         WHERE var_appli_oldlicencno = :oldLicencNo
           AND num_appli_ulbid = :orgId
         ORDER BY num_appli_id DESC`,
        { oldLicencNo, orgId },
        opts
      )
    ).rows || [];

    if (appliRows.length === 0) {
      return res.status(404).json({ success: false, message: "No Licence Found", data: null });
    }

    const appliId = appliRows[0].NUM_APPLI_ID;

    const tradeTypes = (
      await connection.execute(
        `SELECT d.num_applitradetype_id, d.num_applitradetype_appliid, d.num_applitradetype_trdtypid,
                NVL(d.num_applitrade_traderate, 0) AS "Rate",
                r.num_rate_tradetypename AS tradetype,
                r.num_rate_id AS tradetypeid,
                t.aomk_tradetype_tradecategoryid AS "TRADECATEGORYID",
                c.var_tradecategory_name AS "TRADECATEGORYNAME"
         FROM aomk_applitradetyp_det d
         INNER JOIN aomk_rate_mas r
           ON r.num_rate_id = d.num_applitradetype_trdtypid
          AND r.num_rate_ulbid = d.num_applitradetyp_ulbid
         LEFT JOIN aomk_tradetype_mas t
           ON t.num_tradetype_id = r.num_rate_tradetypeid
          AND t.aomk_tradetype_ulbid = r.num_rate_ulbid
         LEFT JOIN aomk_tradecategory_mas c
           ON c.num_tradecategory_id = t.aomk_tradetype_tradecategoryid
          AND c.num_tradecategory_ulbid = r.num_rate_ulbid
         WHERE d.num_applitradetype_appliid = :appliId
           AND d.num_applitradetyp_ulbid = :orgId`,
        { appliId, orgId },
        opts
      )
    ).rows || [];

    const trades = (
      await connection.execute(
        `SELECT num_applitrade_id, num_applitrade_appliid, num_applitrade_tradeid
         FROM aomk_applitrade_det
         WHERE num_applitrade_appliid = :appliId
           AND num_applitrade_ulbid = :orgId`,
        { appliId, orgId },
        opts
      )
    ).rows || [];

    const rawDirectors = (
      await connection.execute(
        `SELECT num_applidirector_id AS "directorId",
                num_applidirector_aadhaarno AS "adharno",
                var_applidirector_name AS "dirctorname",
                num_applidirector_mobileno AS "mobileno",
                var_applidirector_emailid AS "email",
                var_applidirector_gender AS "gender",
                var_applidirector_address AS "address",
                num_applidirector_applitype AS "applitypeid",
                var_applitype_name AS "applitypename",
                blo_applitype_photo AS "imgDirectorImage",
                Var_AppliDirector_VoterId AS "VoterId"
         FROM market.aomk_applidirector_det
         INNER JOIN market.aomk_applitype_mas
           ON num_applitype_id = num_applidirector_applitype
         WHERE num_applidirector_appliid = :appliId
           AND num_applidirector_ulbid = :orgId`,
        { appliId, orgId },
        opts
      )
    ).rows || [];

    const directors = await Promise.all(
      rawDirectors.map(async (d) => ({
        ...d,
        imgDirectorImage: await blobToBase64(d.imgDirectorImage, "data:image/jpg;base64,"),
      }))
    );

    const rawDocs = (
      await connection.execute(
        `SELECT docid AS "primaryDocId",
                num_applidoc_appliid AS "AppliId",
                docid AS "docId",
                var_applidoc_doctype AS "FileType",
                blo_applidoc_image AS "filebyte",
                doctypename
         FROM view_document_mas
         LEFT JOIN aomk_applidoc_det
           ON docid = num_applidoc_docid
          AND num_applidoc_appliid = :appliId`,
        { appliId },
        opts
      )
    ).rows || [];

    const documents = await Promise.all(
      rawDocs.map(async (doc) => ({
        ...doc,
        filebyte: await blobToBase64(doc.filebyte),
      }))
    );

    const licRows = (
      await connection.execute(
        `SELECT num_mktlice_id
         FROM aomk_mktlice_mas
         WHERE num_mktlice_appliid = :appliId`,
        { appliId },
        opts
      )
    ).rows || [];

    let arrears = [];
    if (licRows.length > 0) {
      const marketLicenseId = licRows[0].NUM_MKTLICE_ID;
      arrears = (
        await connection.execute(
          `SELECT num_arrears_yearid, num_arrears_arrears, num_arrears_current
           FROM aomk_arrears_det
           WHERE num_arrears_licenceid = :marketLicenseId
             AND num_arrears_ulbid = :orgId`,
          { marketLicenseId, orgId },
          opts
        )
      ).rows || [];
    }

    return res.status(200).json({
      success: true,
      data: {
        application: {
          ...appliRows[0],
          NUM_MKTLICE_ID: licRows[0]?.NUM_MKTLICE_ID ?? null,
        },
        tradeTypes,
        trades,
        directors,
        documents,
        arrears,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (err) {
        console.error("Oracle connection close error:", err);
      }
    }
  }
};

// 8. Post-procedure Director Image & Document BLOB sync
const parsePositiveInt = (val) => {
  const n = Number(val);
  return Number.isInteger(n) && n > 0 ? n : null;
};

const stripDataUrlPrefix = (raw) =>
  String(raw ?? "")
    .trim()
    .replace(/^data:[^;]+;base64,/, "")
    .replace(/\s+/g, "");

const ALLOWED_IMAGE_EXTS = new Set([".JPG", ".JPEG", ".PNG"]);
const ALLOWED_DOC_EXTS = new Set([
  ".JPG",
  ".JPEG",
  ".PNG",
  ".XLSX",
  ".XLS",
  ".DOCX",
  ".PDF",
]);
const IMAGE_ONLY_DOC_IDS = new Set([7, 8]);

const normalizeFileExtension = (rawExt) => {
  const trimmed = String(rawExt ?? "").trim();
  if (!trimmed) return "";
  return trimmed.startsWith(".") ? trimmed.toLowerCase() : `.${trimmed.toLowerCase()}`;
};

const saveLicenseMedia = async (req, res) => {
  let connection;
  try {
    const outApplicationId = parsePositiveInt(
      req.body?.appId ?? req.body?.outApplicationId
    );
    const orgId = parsePositiveInt(
      req.body?.orgId ?? req.body?.ulbId ?? req.body?.org_id
    );
    const directors = Array.isArray(req.body?.directors)
      ? req.body.directors
      : [];
    const documents = Array.isArray(req.body?.documents)
      ? req.body.documents
      : [];

    if (!outApplicationId) {
      return res.status(400).json({
        success: false,
        message: "Valid appId is required.",
      });
    }

    if (directors.length === 0 && documents.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one director image or document is required.",
      });
    }

    // 1. Validate directors before opening/mutating DB
    const preparedDirectors = [];
    for (let i = 0; i < directors.length; i += 1) {
      const dr = directors[i];
      const directorId = parsePositiveInt(dr?.directorId);
      if (!directorId) {
        return res.status(400).json({
          success: false,
          message: `Valid directorId is required for director at index ${i}.`,
        });
      }

      const base64Clean = stripDataUrlPrefix(dr?.imgDirectorImage);
      if (!base64Clean) {
        return res.status(400).json({
          success: false,
          message: "For Every Director, Director Image Compulsory",
        });
      }

      const imgBuffer = Buffer.from(base64Clean, "base64");
      if (!imgBuffer || imgBuffer.length === 0) {
        return res.status(400).json({
          success: false,
          message: `Invalid or empty image data for directorId ${directorId}.`,
        });
      }

      preparedDirectors.push({ directorId, imgBuffer });
    }

    // 2. Validate documents (docId, fileType, extension rules, and non-empty bytes)
    const preparedDocuments = [];
    for (let i = 0; i < documents.length; i += 1) {
      const doc = documents[i];
      const docId = parsePositiveInt(doc?.docId);
      if (!docId) {
        return res.status(400).json({
          success: false,
          message: `Valid positive docId is required for document at index ${i}.`,
        });
      }

      const rawFileType = doc?.FileType ?? doc?.fileType ?? doc?.fileName ?? "";
      const extWithDot = normalizeFileExtension(
        String(rawFileType).includes(".") && !String(rawFileType).startsWith(".")
          ? rawFileType.slice(rawFileType.lastIndexOf("."))
          : rawFileType
      );
      const upperExt = extWithDot.toUpperCase();

      if (!extWithDot) {
        return res.status(400).json({
          success: false,
          message: `Valid FileType / file extension is required for document docId ${docId}.`,
        });
      }

      if (IMAGE_ONLY_DOC_IDS.has(docId)) {
        if (!ALLOWED_IMAGE_EXTS.has(upperExt)) {
          return res.status(400).json({
            success: false,
            message: `Only .jpg, .jpeg, .png files are allowed for document docId ${docId}.`,
          });
        }
      } else if (!ALLOWED_DOC_EXTS.has(upperExt)) {
        return res.status(400).json({
          success: false,
          message:
            "Only .jpg, .jpeg, .png, .xlsx, .xls, .docx, .pdf files are allowed.",
        });
      }

      const base64Doc = stripDataUrlPrefix(doc?.filebyte);
      if (!base64Doc) {
        return res.status(400).json({
          success: false,
          message: `Document file data is missing for document docId ${docId}.`,
        });
      }

      const docBuffer = Buffer.from(base64Doc, "base64");
      if (!docBuffer || docBuffer.length === 0) {
        return res.status(400).json({
          success: false,
          message: `Invalid or empty file data for document docId ${docId}.`,
        });
      }

      preparedDocuments.push({
        requestedPrimaryDocId: parsePositiveInt(doc?.primaryDocId),
        docId,
        fileType: extWithDot,
        docBuffer,
      });
    }

    connection = await getConnection();

    // 3. Update director images
    let countDirectorImg = 0;
    for (const dr of preparedDirectors) {
      const sql = orgId
        ? `UPDATE aomk_applidirector_det
           SET blo_applitype_photo = :BlobDirectorImg
           WHERE num_applidirector_id = :directorId
             AND num_applidirector_appliid = :outApplicationId
             AND num_applidirector_ulbid = :orgId`
        : `UPDATE aomk_applidirector_det
           SET blo_applitype_photo = :BlobDirectorImg
           WHERE num_applidirector_id = :directorId
             AND num_applidirector_appliid = :outApplicationId`;

      const binds = orgId
        ? {
            BlobDirectorImg: { val: dr.imgBuffer, type: oracledb.BLOB },
            directorId: dr.directorId,
            outApplicationId,
            orgId,
          }
        : {
            BlobDirectorImg: { val: dr.imgBuffer, type: oracledb.BLOB },
            directorId: dr.directorId,
            outApplicationId,
          };

      const updRes = await connection.execute(sql, binds, {
        autoCommit: false,
      });
      countDirectorImg += updRes.rowsAffected || 0;
    }

    if (preparedDirectors.length > 0 && countDirectorImg === 0) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "Director Image Upload Failed",
      });
    }

    // 4. Replace & insert documents with collision-safe num_applidoc_id
    let countDocInsert = 0;
    if (preparedDocuments.length > 0) {
      const delSql = orgId
        ? `DELETE FROM aomk_applidoc_det
           WHERE num_applidoc_appliid = :outApplicationId
             AND num_applidoc_ulbid = :orgId`
        : `DELETE FROM aomk_applidoc_det
           WHERE num_applidoc_appliid = :outApplicationId`;

      await connection.execute(
        delSql,
        orgId ? { outApplicationId, orgId } : { outApplicationId },
        { autoCommit: false }
      );

      // Compute current max ID inside the active transaction to avoid collisions
      const maxIdRes = await connection.execute(
        `SELECT NVL(MAX(num_applidoc_id), 0) AS MAX_ID FROM aomk_applidoc_det`,
        {},
        {
          outFormat: oracledb.OUT_FORMAT_OBJECT,
          autoCommit: false,
        }
      );
      let nextDocId = Number(maxIdRes.rows?.[0]?.MAX_ID ?? 0);

      for (let i = 0; i < preparedDocuments.length; i += 1) {
        const doc = preparedDocuments[i];
        nextDocId += 1;
        const primaryDocId = nextDocId;

        const insSql = orgId
          ? `INSERT INTO aomk_applidoc_det
               (num_applidoc_id, num_applidoc_appliid, num_applidoc_docid, var_applidoc_doctype, blo_applidoc_image, num_applidoc_ulbid)
             VALUES
               (:primaryDocId, :outApplicationId, :docId, :fileType, :BlobDocFile, :orgId)`
          : `INSERT INTO aomk_applidoc_det
               (num_applidoc_id, num_applidoc_appliid, num_applidoc_docid, var_applidoc_doctype, blo_applidoc_image)
             VALUES
               (:primaryDocId, :outApplicationId, :docId, :fileType, :BlobDocFile)`;

        const insBinds = orgId
          ? {
              primaryDocId,
              outApplicationId,
              docId: doc.docId,
              fileType: doc.fileType,
              BlobDocFile: { val: doc.docBuffer, type: oracledb.BLOB },
              orgId,
            }
          : {
              primaryDocId,
              outApplicationId,
              docId: doc.docId,
              fileType: doc.fileType,
              BlobDocFile: { val: doc.docBuffer, type: oracledb.BLOB },
            };

        const insRes = await connection.execute(insSql, insBinds, {
          autoCommit: false,
        });
        countDocInsert += insRes.rowsAffected || 0;
      }

      if (countDocInsert !== preparedDocuments.length) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: "Document Save Failed",
        });
      }
    }

    await connection.commit();
    return res.status(200).json({
      success: true,
      message: "Director images and documents saved successfully.",
      directorImagesUpdated: countDirectorImg,
      documentsInserted: countDocInsert,
    });
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rbErr) {
        console.error("Rollback error:", rbErr);
      }
    }
    console.error("saveLicenseMedia error:", error);
    return res.status(500).json({ success: false, message: error.message });
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (err) {
        console.error("Oracle connection close error:", err);
      }
    }
  }
};

const MONTH_INDEX_MAP = {
  JAN: 0,
  FEB: 1,
  MAR: 2,
  APR: 3,
  MAY: 4,
  JUN: 5,
  JUL: 6,
  AUG: 7,
  SEP: 8,
  OCT: 9,
  NOV: 10,
  DEC: 11,
};

const sanitizeDelim = (val, fallback = "") => {
  if (val === undefined || val === null) return fallback;
  const cleaned = String(val).replace(/[$#]/g, " ").trim();
  return cleaned.length > 0 ? cleaned : fallback;
};

const parseDateOrNull = (val) => {
  if (!val) return null;
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? null : val;
  }

  const raw = String(val).trim();
  if (!raw) return null;

  const ddMmmYyyy = raw.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/);
  if (ddMmmYyyy) {
    const day = Number(ddMmmYyyy[1]);
    const month = MONTH_INDEX_MAP[ddMmmYyyy[2].toUpperCase()];
    const year = Number(ddMmmYyyy[3]);
    if (month !== undefined) {
      return new Date(year, month, day);
    }
  }

  const yyyyMmDd = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (yyyyMmDd) {
    return new Date(
      Number(yyyyMmDd[1]),
      Number(yyyyMmDd[2]) - 1,
      Number(yyyyMmDd[3])
    );
  }

  const ddMmYyyy = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (ddMmYyyy) {
    return new Date(
      Number(ddMmYyyy[3]),
      Number(ddMmYyyy[2]) - 1,
      Number(ddMmYyyy[1])
    );
  }

  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
};

const parseTradeIdsStr = (rawStr) => {
  const str = String(rawStr ?? "").trim();
  if (!str) return [];
  return str
    .split("#")
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      const firstPart = item.split("$")[0]?.trim() ?? "";
      return /^\d+$/.test(firstPart) ? Number(firstPart) : NaN;
    });
};

const normalizeAndValidateTradeStr = (rawStr) => {
  const ids = parseTradeIdsStr(rawStr);
  if (ids.length === 0 || ids.some((n) => !Number.isInteger(n) || n <= 0)) {
    return {
      valid: false,
      value: "",
      message:
        "In_Applitrade_Str must contain valid positive numeric trade IDs from AOMK_TRADE_MAS (e.g. '21' or '21#22').",
    };
  }
  return { valid: true, value: Array.from(new Set(ids)).join("#") };
};

const normalizeAndValidateTradeTypeStr = (rawStr) => {
  const str = String(rawStr ?? "").trim();
  if (!str) {
    return {
      valid: false,
      value: "",
      message:
        "In_Applitradetype_Str must contain valid tradeTypeId$rate pairs (e.g. '11$1500').",
    };
  }

  const entries = str
    .split("#")
    .map((item) => item.trim())
    .filter(Boolean);

  if (entries.length === 0) {
    return {
      valid: false,
      value: "",
      message: "In_Applitradetype_Str cannot be empty.",
    };
  }

  const normalized = [];
  for (const entry of entries) {
    const parts = entry
      .split(/[$ ,]+/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length < 2) {
      return {
        valid: false,
        value: "",
        message: `Invalid trade type/rate entry '${entry}' in In_Applitradetype_Str (expected 'typeId$rate').`,
      };
    }

    const typeId = Number(parts[0]);
    const rate = Number(parts[1]);
    if (
      !Number.isInteger(typeId) ||
      typeId <= 0 ||
      !Number.isFinite(rate) ||
      rate < 0
    ) {
      return {
        valid: false,
        value: "",
        message: `Invalid numeric typeId or rate in '${entry}' (In_Applitradetype_Str).`,
      };
    }
    normalized.push(`${typeId}$${rate}`);
  }

  return { valid: true, value: normalized.join("#") };
};

const normalizeAndValidateDirectorStr = (rawStr, mode) => {
  const str = String(rawStr ?? "").trim();
  if (!str) {
    return {
      valid: false,
      value: "",
      message: "In_Applidirector_Str cannot be empty.",
    };
  }

  const entries = str
    .split("#")
    .map((item) => item.trim())
    .filter(Boolean);

  if (entries.length === 0) {
    return {
      valid: false,
      value: "",
      message: "At least one director entry is required in In_Applidirector_Str.",
    };
  }

  const normalized = [];
  for (let idx = 0; idx < entries.length; idx += 1) {
    const parts = entries[idx].split("$");
    const hasVoter = parts.length >= 9;

    const dirId =
      Number(String(parts[0] ?? idx + 1).replace(/\D/g, "")) || idx + 1;
    const name = sanitizeDelim(parts[1], "");
    const voterId = hasVoter ? sanitizeDelim(parts[2], ".") : ".";
    const address = sanitizeDelim(parts[hasVoter ? 3 : 2], ".");
    const mobileRaw = String(parts[hasVoter ? 4 : 3] ?? "").replace(/\D/g, "");
    const mobile = Number(mobileRaw);
    const email = sanitizeDelim(parts[hasVoter ? 5 : 4], ".");
    const gender = sanitizeDelim(parts[hasVoter ? 6 : 5], "O") || "O";
    const appliType = Number(
      String(parts[hasVoter ? 7 : 6] ?? "").replace(/\D/g, "")
    );
    const idNumRaw = String(parts[hasVoter ? 8 : 7] ?? "").replace(/\D/g, "");
    const idNum = Number(idNumRaw);

    if (!name) {
      return {
        valid: false,
        value: "",
        message: `Director #${idx + 1} name is required in In_Applidirector_Str.`,
      };
    }
    if (!mobileRaw || !Number.isFinite(mobile) || mobile <= 0) {
      return {
        valid: false,
        value: "",
        message: `Director #${idx + 1} mobile number must be numeric in In_Applidirector_Str.`,
      };
    }
    if (!Number.isInteger(appliType) || appliType <= 0) {
      return {
        valid: false,
        value: "",
        message: `Director #${idx + 1} applicant type ID must be a positive number.`,
      };
    }
    if (!idNumRaw || !Number.isFinite(idNum) || idNum <= 0) {
      return {
        valid: false,
        value: "",
        message: `Director #${idx + 1} ID number must be numeric in In_Applidirector_Str.`,
      };
    }

    const fields =
      Number(mode) === 2
        ? [dirId, name, address, mobile, email, gender, appliType, idNum]
        : [
            dirId,
            name,
            voterId,
            address,
            mobile,
            email,
            gender,
            appliType,
            idNum,
          ];

    normalized.push(fields.join("$"));
  }

  return { valid: true, value: normalized.join("#") };
};

const normalizeArrearsStr = (rawStr) => {
  const str = String(rawStr ?? "").trim();
  if (!str) return "1$0$0";

  const entries = str
    .split("#")
    .map((item) => item.trim())
    .filter(Boolean);

  if (entries.length === 0) return "1$0$0";

  const normalized = entries.map((entry) => {
    const parts = entry
      .split(/[$ ,]+/)
      .map((p) => p.trim())
      .filter(Boolean);
    const yearId = Number(parts[0]) || 1;
    const arrear = Number(parts[1]);
    const current = Number(parts[2]);
    return `${yearId}$${Number.isFinite(arrear) && arrear >= 0 ? arrear : 0}$${
      Number.isFinite(current) && current >= 0 ? current : 0
    }`;
  });

  return normalized.join("#");
};

const saveLicenseEntry = async (req, res) => {
  let connection;
  try {
    const body = req.body || {};

    const inUserId = String(
      body.In_UserId ?? req.user?.userId ?? req.user?.userid ?? ""
    ).trim();
    const inMode = Number(body.In_Mode ?? 1);

    if (!inUserId) {
      return res.status(400).json({
        success: false,
        errCode: -190,
        message: "Parameter Userid Is Not Set",
        appId: 0,
        appliNo: null,
      });
    }

    if (![1, 2].includes(inMode)) {
      return res.status(400).json({
        success: false,
        errCode: -105,
        message: "In_Mode must be 1 (Insert) or 2 (Update).",
        appId: 0,
        appliNo: null,
      });
    }

    const parsedAppId =
      body.In_Appid !== undefined &&
      body.In_Appid !== null &&
      body.In_Appid !== ""
        ? Number(body.In_Appid)
        : null;
    const inAppId =
      inMode === 2
        ? parsedAppId
        : Number.isFinite(parsedAppId)
          ? parsedAppId
          : 0;

    if (inMode === 2 && (!Number.isInteger(inAppId) || inAppId <= 0)) {
      return res.status(400).json({
        success: false,
        errCode: -110,
        message: "Valid In_Appid is required for Update (In_Mode = 2).",
        appId: 0,
        appliNo: null,
      });
    }

    const rawAppliNo =
      body.In_AppliNo !== undefined && body.In_AppliNo !== null
        ? String(body.In_AppliNo).trim()
        : "";
    const inAppliNo =
      rawAppliNo || (inMode === 2 && inAppId ? `MK${inAppId}` : "0");

    const inShopName = sanitizeDelim(body.In_ShopName, "") || null;
    if (!inShopName) {
      return res.status(400).json({
        success: false,
        errCode: -120,
        message: "Parameter Shop Name Is Not Set",
        appId: 0,
        appliNo: null,
      });
    }

    const tradeCheck = normalizeAndValidateTradeStr(body.In_Applitrade_Str);
    if (!tradeCheck.valid) {
      return res.status(400).json({
        success: false,
        errCode: -131,
        message: tradeCheck.message,
        appId: 0,
        appliNo: null,
      });
    }

    const tradeTypeCheck = normalizeAndValidateTradeTypeStr(
      body.In_Applitradetype_Str
    );
    if (!tradeTypeCheck.valid) {
      return res.status(400).json({
        success: false,
        errCode: -132,
        message: tradeTypeCheck.message,
        appId: 0,
        appliNo: null,
      });
    }

    const directorCheck = normalizeAndValidateDirectorStr(
      body.In_Applidirector_Str,
      inMode
    );
    if (!directorCheck.valid) {
      return res.status(400).json({
        success: false,
        errCode: -133,
        message: directorCheck.message,
        appId: 0,
        appliNo: null,
      });
    }

    const clientIp =
      sanitizeDelim(body.in_ipaddr, "") ||
      req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
      req.socket?.remoteAddress ||
      "127.0.0.1";

    const parsedLicDays =
      body.In_LicDays !== undefined &&
      body.In_LicDays !== null &&
      body.In_LicDays !== ""
        ? Number(body.In_LicDays)
        : null;

    const inOrgId = Number(body.In_OrgId) || 0;
    let resolvedMktLiceId =
      body.in_MktLice_id !== undefined &&
      body.in_MktLice_id !== null &&
      body.in_MktLice_id !== ""
        ? Number(body.in_MktLice_id)
        : null;

    connection = await getConnection();

    const tradeIdsToCheck = tradeCheck.value.split("#").map(Number);
    const placeholders = tradeIdsToCheck.map((_, idx) => `:t${idx}`).join(", ");
    const tradeBinds = tradeIdsToCheck.reduce(
      (acc, id, idx) => ({ ...acc, [`t${idx}`]: id }),
      {}
    );
    const validTradesRes = await connection.execute(
      `SELECT num_trade_id
       FROM aomk_trade_mas
       WHERE num_trade_id IN (${placeholders})`,
      tradeBinds,
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    const foundTradeIds = new Set(
      (validTradesRes.rows || []).map((r) =>
        Number(r.NUM_TRADE_ID ?? r.num_trade_id)
      )
    );
    const missingTradeIds = tradeIdsToCheck.filter(
      (id) => !foundTradeIds.has(id)
    );
    if (missingTradeIds.length > 0) {
      return res.status(400).json({
        success: false,
        errCode: -2291,
        message: `Trade ID(s) [${missingTradeIds.join(", ")}] do not exist in AOMK_TRADE_MAS.`,
        appId: 0,
        appliNo: null,
      });
    }

    if (
      inMode === 2 &&
      (!resolvedMktLiceId || !Number.isFinite(resolvedMktLiceId)) &&
      inAppId
    ) {
      const mktLookup = await connection.execute(
        `SELECT num_mktlice_id, num_mktlice_ulbid
         FROM aomk_mktlice_mas
         WHERE num_mktlice_appliid = :appliId
           AND (num_mktlice_ulbid = :orgId OR num_mktlice_ulbid IS NULL)
         ORDER BY num_mktlice_id DESC`,
        { appliId: inAppId, orgId: inOrgId },
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
      );
      if (mktLookup.rows?.length > 0) {
        resolvedMktLiceId = Number(mktLookup.rows[0].NUM_MKTLICE_ID) || null;
      } else {
        const anyOrgLookup = await connection.execute(
          `SELECT num_mktlice_id, num_mktlice_ulbid
           FROM aomk_mktlice_mas
           WHERE num_mktlice_appliid = :appliId
           ORDER BY num_mktlice_id DESC`,
          { appliId: inAppId },
          { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        if (anyOrgLookup.rows?.length > 0) {
          resolvedMktLiceId = Number(anyOrgLookup.rows[0].NUM_MKTLICE_ID) || null;
        }
      }
    }

    if (inMode === 2 && !resolvedMktLiceId) {
      return res.status(400).json({
        success: false,
        errCode: -150,
        message: `No Market License ID (num_mktlice_id) found in aomk_mktlice_mas for applicationId=${inAppId}, orgId=${inOrgId}. Please open this record from License Entry List or save as a new entry (Mode 1).`,
        appId: 0,
        appliNo: null,
      });
    }

    const binds = {
      In_UserId: inUserId,
      In_Appid: inAppId,
      In_AppliNo: inAppliNo,
      In_Mode: inMode,
      In_OldLicencNo: body.In_OldLicencNo
        ? sanitizeDelim(body.In_OldLicencNo, null)
        : null,
      In_ShopName: inShopName,
      In_PANNo: body.In_PANNo
        ? sanitizeDelim(body.In_PANNo, "").toUpperCase()
        : "",
      In_ContactNo:
        Number(String(body.In_ContactNo ?? "").replace(/\D/g, "")) || 0,
      In_Email: body.In_Email ? sanitizeDelim(body.In_Email, "") : "",
      In_Address: body.In_Address ? sanitizeDelim(body.In_Address, "") : "",
      In_ZoneId: Number(body.In_ZoneId) || 0,
      In_WardId: Number(body.In_WardId) || 0,
      In_IsProd: body.In_IsProd === "Y" ? "Y" : "N",
      In_OwnSpace: body.In_OwnSpace === "Y" ? "Y" : "N",
      In_Agrmentwith: sanitizeDelim(body.In_Agrmentwith, ""),
      In_Area: Number(body.In_Area) || 0,
      In_IsCorpNOC: body.In_IsCorpNOC === "Y" ? "Y" : "N",
      In_BusStartYr: Number(body.In_BusStartYr) || 0,
      In_ShopActNo: sanitizeDelim(body.In_ShopActNo, ""),
      In_foodlicno: sanitizeDelim(body.In_foodlicno, ""),
      In_LicDays: Number.isFinite(parsedLicDays) ? parsedLicDays : null,
      In_Applitrade_Str: tradeCheck.value,
      In_Applitradetype_Str: tradeTypeCheck.value,
      In_Applidirector_Str: directorCheck.value,
      In_Source: sanitizeDelim(body.In_Source, "DEPT") || "DEPT",
      In_ShopNameMar: sanitizeDelim(body.In_ShopNameMar, ""),
      In_PlaceOwnerName: sanitizeDelim(body.In_PlaceOwnerName, ""),
      In_PlaceOwnerAddress: sanitizeDelim(body.In_PlaceOwnerAddress, ""),
      In_FromDate: {
        val: parseDateOrNull(body.In_FromDate),
        type: oracledb.DB_TYPE_DATE,
      },
      In_ToDate: {
        val: parseDateOrNull(body.In_ToDate),
        type: oracledb.DB_TYPE_DATE,
      },
      in_amount: Number(body.in_amount) || 0,
      in_MktLice_id: resolvedMktLiceId,
      In_OrgId: inOrgId,
      in_ipaddr: String(clientIp),
      in_licensetypeid: Number(body.in_licensetypeid) || 1,
      in_Arrears_str: normalizeArrearsStr(body.in_Arrears_str),
      In_arrAmount: Number(body.In_arrAmount) || 0,

      Out_Errorcode: { type: oracledb.NUMBER, dir: oracledb.BIND_OUT },
      Out_Errormsg: {
        type: oracledb.STRING,
        dir: oracledb.BIND_OUT,
        maxSize: 1000,
      },
      Out_Appid: { type: oracledb.NUMBER, dir: oracledb.BIND_OUT },
      Out_AppliNo: {
        type: oracledb.STRING,
        dir: oracledb.BIND_OUT,
        maxSize: 100,
      },
    };

    const plsql = `
      BEGIN
        aomk_licenseentry_ins(
          :In_UserId,
          :In_Appid,
          :In_AppliNo,
          :In_Mode,
          :In_OldLicencNo,
          :In_ShopName,
          :In_PANNo,
          :In_ContactNo,
          :In_Email,
          :In_Address,
          :In_ZoneId,
          :In_WardId,
          :In_IsProd,
          :In_OwnSpace,
          :In_Agrmentwith,
          :In_Area,
          :In_IsCorpNOC,
          :In_BusStartYr,
          :In_ShopActNo,
          :In_foodlicno,
          :In_LicDays,
          :In_Applitrade_Str,
          :In_Applitradetype_Str,
          :In_Applidirector_Str,
          :In_Source,
          :In_ShopNameMar,
          :In_PlaceOwnerName,
          :In_PlaceOwnerAddress,
          :In_FromDate,
          :In_ToDate,
          :in_amount,
          :in_MktLice_id,
          :In_OrgId,
          :in_ipaddr,
          :in_licensetypeid,
          :in_Arrears_str,
          :In_arrAmount,
          :Out_Errorcode,
          :Out_Errormsg,
          :Out_Appid,
          :Out_AppliNo
        );
      END;
    `;

    const result = await connection.execute(plsql, binds, {
      autoCommit: false,
    });
    const out = result.outBinds || {};

    const errCode = Number(out.Out_Errorcode);
    const success = errCode === 9999;

    return res.status(success ? 200 : 400).json({
      success,
      errCode,
      message: out.Out_Errormsg || "",
      appId: out.Out_Appid ?? 0,
      appliNo: out.Out_AppliNo || null,
    });
  } catch (err) {
    console.error("aomk_licenseentry_ins execution error:", err);
    return res.status(500).json({
      success: false,
      errCode: -500,
      message:
        err.message || "Internal server error while saving license entry.",
    });
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (closeErr) {
        console.error("Oracle connection close error:", closeErr);
      }
    }
  }
};



const getLicenseAutofillDetails = async (req, res) => {
  let connection;
  try {
    const {
      applicationId,
      marketLicenseId,
      oldLicenseNo,
      ulbId: bodyUlbId,
      orgId: bodyOrgId,
    } = req.body || {};

    const ulbId = Number(
      bodyUlbId ?? bodyOrgId ?? req.user?.ulbId ?? req.user?.orgId
    );
    const trimmedOldLic = oldLicenseNo ? String(oldLicenseNo).trim() : "";

    if (!ulbId || Number.isNaN(ulbId)) {
      return res.status(400).json({
        success: false,
        message: "Valid ulbId / orgId is required.",
      });
    }

    if (!applicationId && !trimmedOldLic) {
      return res.status(400).json({
        success: false,
        message: "Either applicationId or oldLicenseNo is required.",
      });
    }

    connection = await getConnection();

    let headerSql;
    let headerBinds;

    if (applicationId) {
      const mktId =
        marketLicenseId !== undefined &&
        marketLicenseId !== null &&
        String(marketLicenseId).trim() !== ""
          ? Number(marketLicenseId)
          : null;

      headerSql = `
        SELECT
          a.num_appli_id                  AS "APPLICATIONID",
          m.num_mktlice_id                AS "MARKETLICENSEID",
          a.var_appli_applino             AS "APPLICATIONNO",
          a.var_appli_applidt             AS "APPLICATIONDATE",
          a.var_appli_oldlicencno         AS "OLDLICENCNO",
          m.var_mktlice_licenceno         AS "LICENCENO",
          NVL(m.var_mktlice_shopname, a.var_appli_shopname) AS "SHOPNAME",
          a.var_appli_shopnamemar         AS "SHOPNAMEMAR",
          NVL(m.var_mktlice_panno, a.var_appli_panno)       AS "PANNO",
          a.num_appli_contactno           AS "CONTACTNO",
          NVL(m.var_mktlice_email, a.var_appli_email)       AS "EMAIL",
          NVL(m.var_mktlice_address, a.var_appli_address)   AS "ADDRESS",
          a.num_appli_wardid              AS "WARDID",
          a.num_appli_zoneid              AS "ZONEID",
          NVL(m.var_mktlice_isprod, a.var_appli_isprod)     AS "ISPROD",
          NVL(m.var_mktlice_ownspace, a.var_appli_ownspace) AS "OWNSPACE",
          NVL(m.var_mktlice_agrmentwith, a.var_appli_agrmentwith) AS "AGRMENTWITH",
          NVL(m.num_mktlice_area, a.num_appli_area)         AS "AREA",
          NVL(m.var_mktlice_iscorpnoc, a.var_appli_iscorpnoc) AS "ISCORPNOC",
          NVL(m.num_mktlice_busstartyr, a.num_appli_busstartyr) AS "BUSSTARTYR",
          NVL(m.var_mktlice_shopactno, a.var_appli_shopactno) AS "SHOPACTNO",
          NVL(m.var_mktlice_foodlicno, a.var_appli_foodlicno) AS "FOODLICNO",
          NVL(m.num_mktlice_licdays, a.num_appli_licdays)   AS "LICDAYS",
          a.var_appli_placeownername      AS "PLACEOWNERNAME",
          a.var_appli_placeowneraddress   AS "PLACEOWNERADDRESS",
          a.dat_appli_fromdt              AS "FROMDATE",
          a.dat_appli_todt                AS "TODATE",
          NVL(a.num_appli_amount, 0)      AS "AMOUNT",
          a.num_appli_licensetypeid       AS "LICENSETYPEID",
          NVL(m.num_mktlice_arreasamt, 0) AS "ARREARSAMT"
        FROM aomk_appli_mas a
        LEFT JOIN aomk_mktlice_mas m
          ON m.num_mktlice_appliid = a.num_appli_id
         AND m.num_mktlice_ulbid = a.num_appli_ulbid
        WHERE a.num_appli_id = :applicationId
          AND a.num_appli_ulbid = :ulbId
          AND (:mktId IS NULL OR m.num_mktlice_id = :mktId)
      `;
      headerBinds = {
        applicationId: Number(applicationId),
        ulbId,
        mktId,
      };
    } else {
      headerSql = `
        SELECT * FROM (
          SELECT
            a.num_appli_id                  AS "APPLICATIONID",
            m.num_mktlice_id                AS "MARKETLICENSEID",
            a.var_appli_applino             AS "APPLICATIONNO",
            a.var_appli_applidt             AS "APPLICATIONDATE",
            a.var_appli_oldlicencno         AS "OLDLICENCNO",
            m.var_mktlice_licenceno         AS "LICENCENO",
            NVL(m.var_mktlice_shopname, a.var_appli_shopname) AS "SHOPNAME",
            a.var_appli_shopnamemar         AS "SHOPNAMEMAR",
            NVL(m.var_mktlice_panno, a.var_appli_panno)       AS "PANNO",
            a.num_appli_contactno           AS "CONTACTNO",
            NVL(m.var_mktlice_email, a.var_appli_email)       AS "EMAIL",
            NVL(m.var_mktlice_address, a.var_appli_address)   AS "ADDRESS",
            a.num_appli_wardid              AS "WARDID",
            a.num_appli_zoneid              AS "ZONEID",
            NVL(m.var_mktlice_isprod, a.var_appli_isprod)     AS "ISPROD",
            NVL(m.var_mktlice_ownspace, a.var_appli_ownspace) AS "OWNSPACE",
            NVL(m.var_mktlice_agrmentwith, a.var_appli_agrmentwith) AS "AGRMENTWITH",
            NVL(m.num_mktlice_area, a.num_appli_area)         AS "AREA",
            NVL(m.var_mktlice_iscorpnoc, a.var_appli_iscorpnoc) AS "ISCORPNOC",
            NVL(m.num_mktlice_busstartyr, a.num_appli_busstartyr) AS "BUSSTARTYR",
            NVL(m.var_mktlice_shopactno, a.var_appli_shopactno) AS "SHOPACTNO",
            NVL(m.var_mktlice_foodlicno, a.var_appli_foodlicno) AS "FOODLICNO",
            NVL(m.num_mktlice_licdays, a.num_appli_licdays)   AS "LICDAYS",
            a.var_appli_placeownername      AS "PLACEOWNERNAME",
            a.var_appli_placeowneraddress   AS "PLACEOWNERADDRESS",
            a.dat_appli_fromdt              AS "FROMDATE",
            a.dat_appli_todt                AS "TODATE",
            NVL(a.num_appli_amount, 0)      AS "AMOUNT",
            a.num_appli_licensetypeid       AS "LICENSETYPEID",
            NVL(m.num_mktlice_arreasamt, 0) AS "ARREARSAMT"
          FROM aomk_appli_mas a
          LEFT JOIN aomk_mktlice_mas m
            ON m.num_mktlice_appliid = a.num_appli_id
           AND m.num_mktlice_ulbid = a.num_appli_ulbid
          WHERE a.var_appli_oldlicencno = :oldLicenseNo
            AND a.num_appli_ulbid = :ulbId
          ORDER BY a.num_appli_id DESC
        ) WHERE ROWNUM = 1
      `;
      headerBinds = {
        oldLicenseNo: trimmedOldLic,
        ulbId,
      };
    }

    const headerRes = await connection.execute(headerSql, headerBinds, {
      outFormat: oracledb.OUT_FORMAT_OBJECT,
    });

    const header = headerRes.rows?.[0] || null;
    if (!header) {
      return res.status(404).json({
        success: false,
        message: "No license / application record found.",
      });
    }

    const resolvedAppliId = Number(header.APPLICATIONID);
    const resolvedMktLiceId = header.MARKETLICENSEID
      ? Number(header.MARKETLICENSEID)
      : null;

    // 1. Selected Trades
    const tradesRes = await connection.execute(
      `SELECT
         num_applitrade_id      AS "APPLITRADEID",
         num_applitrade_appliid AS "APPLIID",
         num_applitrade_tradeid AS "TRADEID"
       FROM aomk_applitrade_det
       WHERE num_applitrade_appliid = :appliId`,
      { appliId: resolvedAppliId },
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

   // 2. Trade Types & Rates
    const tradeTypesRes = await connection.execute(
      `SELECT
         d.num_applitradetype_id          AS "APPLITRADETYPEID",
         d.num_applitradetype_appliid     AS "APPLIID",
         d.num_applitradetype_trdtypid    AS "TRADETYPEID",
         NVL(d.num_applitrade_traderate, 0) AS "RATE",
         r.num_rate_tradetypename         AS "TRADETYPENAME",
         r.num_rate_id                    AS "RATEID",
         t.aomk_tradetype_tradecategoryid AS "TRADECATEGORYID",
         c.var_tradecategory_name         AS "TRADECATEGORYNAME"
       FROM aomk_applitradetyp_det d
       INNER JOIN aomk_rate_mas r
         ON r.num_rate_id = d.num_applitradetype_trdtypid
       LEFT JOIN aomk_tradetype_mas t
         ON t.num_tradetype_id = r.num_rate_tradetypeid
        AND t.aomk_tradetype_ulbid = r.num_rate_ulbid
       LEFT JOIN aomk_tradecategory_mas c
         ON c.num_tradecategory_id = t.aomk_tradetype_tradecategoryid
        AND c.num_tradecategory_ulbid = r.num_rate_ulbid
       WHERE d.num_applitradetype_appliid = :appliId
         AND r.num_rate_ulbid = :ulbId`,
      { appliId: resolvedAppliId, ulbId },
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    // 3. Directors
    const directorsRes = await connection.execute(
      `SELECT
         d.num_applidirector_id         AS "DIRECTORID",
         d.num_applidirector_aadhaarno  AS "ADHARNO",
         d.var_applidirector_name       AS "DIRCTORNAME",
         d.num_applidirector_mobileno   AS "MOBILENO",
         d.var_applidirector_emailid    AS "EMAIL",
         d.var_applidirector_gender     AS "GENDER",
         d.var_applidirector_address    AS "ADDRESS",
         d.num_applidirector_applitype  AS "APPLITYPEID",
         t.var_applitype_name           AS "APPLITYPENAME",
         d.blo_applitype_photo          AS "IMGDIRECTORIMAGE",
         d.Var_AppliDirector_VoterId    AS "VOTERID"
       FROM market.aomk_applidirector_det d
       INNER JOIN market.aomk_applitype_mas t
         ON t.num_applitype_id = d.num_applidirector_applitype
       WHERE d.num_applidirector_appliid = :appliId
       ORDER BY d.num_applidirector_id`,
      { appliId: resolvedAppliId },
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    const directors = await Promise.all(
      (directorsRes.rows || []).map(async (row) => ({
        ...row,
        IMGDIRECTORIMAGE_BASE64: await blobToBase64(row.IMGDIRECTORIMAGE),
        IMGDIRECTORIMAGE: undefined,
      }))
    );

    // 4. Documents
    const docsRes = await connection.execute(
      `SELECT
         v.docid                AS "PRIMARYDOCID",
         a.num_applidoc_appliid AS "APPLIID",
         v.docid                AS "DOCID",
         a.var_applidoc_doctype AS "FILETYPE",
         a.blo_applidoc_image   AS "FILEBYTE",
         v.doctypename          AS "DOCTYPENAME"
       FROM view_document_mas v
       LEFT JOIN aomk_applidoc_det a
         ON a.num_applidoc_docid = v.docid
        AND a.num_applidoc_appliid = :appliId
       ORDER BY v.doctypename`,
      { appliId: resolvedAppliId },
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    const documents = await Promise.all(
      (docsRes.rows || []).map(async (row) => ({
        ...row,
        FILEBYTE_BASE64: await blobToBase64(row.FILEBYTE),
        FILEBYTE: undefined,
      }))
    );

    // 5. Arrears (if license record exists)
    let arrears = [];
    if (resolvedMktLiceId) {
      const arrearsRes = await connection.execute(
        `SELECT
           num_arrears_yearid  AS "YEARID",
           num_arrears_arrears AS "ARREARS",
           num_arrears_current AS "CURRENT"
         FROM aomk_arrears_det
         WHERE num_arrears_licenceid = :mktLiceId
           AND num_arrears_ulbid = :ulbId
         ORDER BY num_arrears_yearid`,
        { mktLiceId: resolvedMktLiceId, ulbId },
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
      );
      arrears = arrearsRes.rows || [];
    }

    return res.status(200).json({
      success: true,
      data: {
        application: header,
        trades: tradesRes.rows || [],
        tradeTypes: tradeTypesRes.rows || [],
        directors,
        documents,
        arrears,
      },
    });
  } catch (error) {
    console.error("getLicenseAutofillDetails error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch license autofill details.",
    });
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (closeErr) {
        console.error("Error closing Oracle connection:", closeErr);
      }
    }
  }
};



const getLicenseEntryList = async (req, res) => {
  try {
    const ulbId = parsePositiveInt(req.body?.ulbId ?? req.body?.orgId ?? req.body?.org_id);
    if (!ulbId) {
      return res.status(400).json({
        success: false,
        message: "Valid ulbId is required.",
        data: [],
      });
    }

    const sql = `
      SELECT
        zm.zonename AS "ZONENAME",
        zm.wardname AS "WARDNAME",
        app.num_appli_id AS "APPLICATIONID",
        mkt.num_mktlice_id AS "MARKETLICENSEID",
        app.var_appli_applino AS "APPLICATIONNO",
        app.var_appli_applidt AS "APPLICATIONDATE",
        NVL(mkt.var_mktlice_shopname, app.var_appli_shopname) AS "SHOPNAME",
        NVL(mkt.num_mktlice_busstartyr, app.num_appli_busstartyr) AS "BUSINESSYEAR",
        NVL(mkt.var_mktlice_panno, app.var_appli_panno) AS "PANNO",
        app.num_appli_contactno AS "CONTACTNO",
        NVL(mkt.var_mktlice_email, app.var_appli_email) AS "EMAIL",
        NVL(mkt.var_mktlice_address, app.var_appli_address) AS "ADDRESS",
        mkt.var_mktlice_licenceno AS "LICENCENO"
      FROM aomk_mktlice_mas mkt
      INNER JOIN aomk_appli_mas app
        ON app.num_appli_id = mkt.num_mktlice_appliid
      LEFT JOIN prop.vw_zonemas zm
        ON zm.zoneid = app.num_appli_zoneid
       AND zm.wardid = app.num_appli_wardid
       AND zm.ulbid = app.num_appli_ulbid
      WHERE mkt.num_mktlice_ulbid = :ulbId
      ORDER BY mkt.num_mktlice_id DESC
    `;

    const data = await runQuery(sql, { ulbId });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message, data: [] });
  }
};

module.exports = {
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
};