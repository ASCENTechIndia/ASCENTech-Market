import React, { useState, useEffect, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import Header from "../../../HOC/Header/Header";
import Navbar from "../../../HOC/Navbar/Navbar";
import HeaderLabel from "../../../Components/HeaderLabel/HeaderLabel";
import SaveButton from "../../../Components/Buttons_save/Savebutton";
import InputField from "../../../Components/InputField/InputField";
import LinkButton from "../../../Components/LinkButton/LinkButton";
import { Field, Formik, Form, ErrorMessage } from "formik";
import { useLanguage } from "../../../Context/LanguageProvider";
import { useAuth } from "../../../Context/AuthContext";
import apiService from "../../../../apiService";
import Table from "../../../Components/Table/Table";

const formatDateDDMMYYYY = (dateValue) => {
  if (!dateValue) return "-";
  if (typeof dateValue === "string" && /^\d{2}\/\d{2}\/\d{4}$/.test(dateValue.trim())) {
    return dateValue.trim();
  }
  const parsed = new Date(dateValue);
  if (isNaN(parsed.getTime())) {
    return String(dateValue);
  }
  const day = String(parsed.getDate()).padStart(2, "0");
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const year = parsed.getFullYear();
  return `${day}/${month}/${year}`;
};

function FrmApplicationEntryList() {
  const { translate } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryMode = new URLSearchParams(location.search).get("@");
  const isRenewalList = queryMode === "2";
  const ulbId = user?.ulbId || user?.UlbId || localStorage.getItem("ulbId");

  const [applications, setApplications] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");

  const initialValues = { search: "" };

  useEffect(() => {
    if (!ulbId) return;

    const fetchApplications = async () => {
      try {
        const response = await apiService.post("FrmApplicationEntryList", {
          ulbId,
          mode: queryMode,
          currentPath: location.pathname,
        });
        if (
          response?.data?.corporationCode === "SMKC" &&
          location.pathname !== "/Transaction/FrmAppliEntryList"
        ) {
          const targetRedirect =
            response?.data?.redirectTo ||
            `/Transaction/FrmAppliEntryList?@=${queryMode || "1"}`;
          navigate(targetRedirect, {
            replace: true,
          });
          return;
        }
        if (response?.data?.data && Array.isArray(response.data.data)) {
          setApplications(response.data.data);
        } else {
          setApplications([]);
        }
      } catch (error) {
        console.error("Error fetching applications:", error);
        setApplications([]);
      }
    };

    fetchApplications();
  }, [ulbId, location.pathname, navigate, queryMode]);

  // Filter applications based on search across all displayed columns (matching .NET filterGrid)
  const filteredApplications = useMemo(() => {
    const trimmed = searchTerm.trim().toLowerCase();
    if (!trimmed) return applications;

    const words = trimmed.split(/\s+/);
    return applications.filter((row) => {
      const searchableText = [
        row.ZONENAME,
        row.WARDNAME,
        row.APPLICATIONNO,
        formatDateDDMMYYYY(row.APPLICATIONDATE),
        row.SHOPNAME,
        row.BUSINESSYEAR,
        row.PANNO,
        row.CONTACTNO,
        row.EMAIL,
        row.ADDRESS,
      ]
        .filter((val) => val !== null && val !== undefined)
        .map((val) => String(val).toLowerCase())
        .join(" ");

      return words.every((word) => searchableText.includes(word));
    });
  }, [applications, searchTerm]);

  // Handle select button click (?@=4 for renewal list @=2, ?@=2 for normal list)
  const handleSelectApplication = (applicationId, applicationNo) => {
    sessionStorage.setItem("AppliList_AppId", applicationId ?? "");
    sessionStorage.setItem("AppliList_AppNo", applicationNo ?? "");
    const targetAt = isRenewalList ? "4" : "2";
    navigate(
      `/Transaction/FrmApplicationEntryMst?@=${targetAt}&applicationId=${applicationId}`
    );
  };

  // Table headers and mapping
  const headers = [
    translate("निवडा"),
    translate("झोन"),
    translate("वार्ड"),
    translate("अर्ज क्रमांक"),
    translate("अर्ज दिनांक"),
    translate("दुकानाचे नांव"),
    translate("व्यवसाय वर्ष"),
    translate("पॅनकार्ड क्र."),
    translate("संपर्क क्र."),
    translate("ईमेल"),
    translate("पत्ता"),
  ];

  const keyMapping = {
    [translate("निवडा")]: "option",
    [translate("झोन")]: "ZONENAME",
    [translate("वार्ड")]: "WARDNAME",
    [translate("अर्ज क्रमांक")]: "APPLICATIONNO",
    [translate("अर्ज दिनांक")]: "APPLICATIONDATE",
    [translate("दुकानाचे नांव")]: "SHOPNAME",
    [translate("व्यवसाय वर्ष")]: "BUSINESSYEAR",
    [translate("पॅनकार्ड क्र.")]: "PANNO",
    [translate("संपर्क क्र.")]: "CONTACTNO",
    [translate("ईमेल")]: "EMAIL",
    [translate("पत्ता")]: "ADDRESS",
  };

  // Map filteredApplications to table data
  const tableData = filteredApplications.map((row) => ({
    ...row,
    option: (
      <LinkButton
        text={translate("निवडा")}
        onClick={() => handleSelectApplication(row.APPLICATIONID, row.APPLICATIONNO)}
      />
    ),
    APPLICATIONDATE: formatDateDDMMYYYY(row.APPLICATIONDATE),
  }));

  return (
    <div>
      <Header />
      <Navbar />
      <div className="container">
        <HeaderLabel className="headerlabel mt-4" text={translate("अर्ज नोंदणी यादी")} />
        <hr />

        <Formik initialValues={initialValues}>
          {({ handleChange }) => (
            <Form>
              <div className="row mb-3 align-items-center mt-4">
                <div className="col-md-6">
                  <Field
                    name="search"
                    component={InputField}
                    className="form-control"
                    placeholder={translate("Search here...")}
                    onChange={(e) => {
                      handleChange(e);
                      setSearchTerm(e.target.value);
                    }}
                  />
                  <ErrorMessage name="search" component="div" className="text-danger" />
                </div>

                <div className="col-12 col-sm-6 col-md-2 d-flex justify-content-end">
                  <SaveButton
                    type="button"
                    text={translate("नविन जोडा")}
                    to={`/Transaction/FrmApplicationEntryMst?@=${
                      isRenewalList ? "3" : "1"
                    }`}
                  />
                </div>
              </div>
            </Form>
          )}
        </Formik>

        <div className="table-responsive mt-4">
          <Table
            headers={headers}
            data={tableData}
            keyMapping={keyMapping}
            noDataMessage={translate("No data found")}
          />
        </div>
      </div>
    </div>
  );
}

export default FrmApplicationEntryList;
