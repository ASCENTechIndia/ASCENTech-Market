import React, { useState, useEffect, useMemo } from "react";
import Header from "../../../HOC/Header/Header";
import Navbar from "../../../HOC/Navbar/Navbar";
import HeaderLabel from "../../../Components/HeaderLabel/HeaderLabel";
import SaveButton from "../../../Components/Buttons_save/Savebutton";
import InputField from "../../../Components/InputField/InputField";
import { useLanguage } from "../../../Context/LanguageProvider";
import Table from "../../../Components/Table/Table";
import LinkButton from "../../../Components/LinkButton/LinkButton";
import { Formik, Form, Field, ErrorMessage } from "formik";
import { useAuth } from "../../../Context/AuthContext";
import { useNavigate } from "react-router-dom";
import apiService from "../../../../apiService";

function FrmLicenseEntryList() {
  const { translate } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();

  const UlbId =
    user?.ulbId ||
    user?.UlbId ||
    user?.orgId ||
    localStorage.getItem("ulbId");

  const [allApplications, setAllApplications] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(false);

  const initialValues = {
    search: "",
  };

  useEffect(() => {
    if (!UlbId) {
      setAllApplications([]);
      return;
    }

    let isMounted = true;

    const fetchApplicationList = async () => {
      try {
        setLoading(true);
        const response = await apiService.post("getLicenseEntryList", {
          ulbId: UlbId,
        });

        const rows = response?.data?.data;
        if (isMounted) {
          setAllApplications(Array.isArray(rows) ? rows : []);
        }
      } catch (error) {
        console.error("Error fetching application list:", error);
        if (isMounted) {
          setAllApplications([]);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchApplicationList();

    return () => {
      isMounted = false;
    };
  }, [UlbId]);

  const filteredApplications = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return allApplications;

    return allApplications.filter((application) => {
      const matches = (value) =>
        value !== null &&
        value !== undefined &&
        String(value).toLowerCase().includes(term);

      return (
        matches(application.APPLICATIONNO) ||
        matches(application.SHOPNAME) ||
        matches(application.CONTACTNO) ||
        matches(application.ADDRESS) ||
        matches(application.ZONENAME) ||
        matches(application.WARDNAME) ||
        matches(application.PANNO) ||
        matches(application.EMAIL)
      );
    });
  }, [allApplications, searchTerm]);

  const handleAddNew = () => {
    navigate("/Transaction/FrmLicenseEntry?mode=1");
  };

  const handleSelectApplication = (row) => {
    const applicationId = row?.APPLICATIONID;
    if (!applicationId) {
      console.error("APPLICATIONID is missing for selected row:", row);
      return;
    }

    const queryParams = new URLSearchParams({
      mode: "2",
      applicationId: String(applicationId),
      ...(row?.MARKETLICENSEID
        ? { marketLicenseId: String(row.MARKETLICENSEID) }
        : {}),
    });

    navigate(`/Transaction/FrmLicenseEntry?${queryParams.toString()}`);
  };

  const colSelect = translate("निवडा");
  const colZone = translate("झोन");
  const colWard = translate("वार्ड");
  const colAppNo = translate("अर्ज क्रमांक");
  const colAppDate = translate("अर्ज दिनांक");
  const colShopName = translate("दुकानाचे नांव");
  const colBusYear = translate("व्यवसाय वर्ष");
  const colPanNo = translate("पॅनकार्ड क्र.");
  const colContact = translate("संपर्क क्र.");
  const colEmail = translate("ईमेल");
  const colAddress = translate("पत्ता");

  const headers = useMemo(
    () => [
      colSelect,
      colZone,
      colWard,
      colAppNo,
      colAppDate,
      colShopName,
      colBusYear,
      colPanNo,
      colContact,
      colEmail,
      colAddress,
    ],
    [
      colSelect,
      colZone,
      colWard,
      colAppNo,
      colAppDate,
      colShopName,
      colBusYear,
      colPanNo,
      colContact,
      colEmail,
      colAddress,
    ]
  );

  const keyMapping = useMemo(
    () => ({
      [colSelect]: "option",
      [colZone]: colZone,
      [colWard]: colWard,
      [colAppNo]: colAppNo,
      [colAppDate]: colAppDate,
      [colShopName]: colShopName,
      [colBusYear]: colBusYear,
      [colPanNo]: colPanNo,
      [colContact]: colContact,
      [colEmail]: colEmail,
      [colAddress]: colAddress,
    }),
    [
      colSelect,
      colZone,
      colWard,
      colAppNo,
      colAppDate,
      colShopName,
      colBusYear,
      colPanNo,
      colContact,
      colEmail,
      colAddress,
    ]
  );

  const tableData = useMemo(
    () =>
      filteredApplications.map((row) => ({
        option: (
          <LinkButton
            text={colSelect}
            onClick={() => handleSelectApplication(row)}
          />
        ),
        [colZone]: row.ZONENAME || "-",
        [colWard]: row.WARDNAME || "-",
        [colAppNo]: row.APPLICATIONNO || "-",
        [colAppDate]: row.APPLICATIONDATE
          ? new Date(row.APPLICATIONDATE).toLocaleDateString("en-GB")
          : "-",
        [colShopName]: row.SHOPNAME || "-",
        [colBusYear]: row.BUSINESSYEAR || "-",
        [colPanNo]: row.PANNO || "-",
        [colContact]: row.CONTACTNO || "-",
        [colEmail]: row.EMAIL || "-",
        [colAddress]: row.ADDRESS || "-",
      })),
    [
      filteredApplications,
      colSelect,
      colZone,
      colWard,
      colAppNo,
      colAppDate,
      colShopName,
      colBusYear,
      colPanNo,
      colContact,
      colEmail,
      colAddress,
    ]
  );

  return (
    <div>
      <Header />
      <Navbar />

      <div className="container">
        <HeaderLabel
          className="headerlabel mt-4"
          text={translate("परवाना प्रवेश यादी")}
        />

        <hr />

        <Formik initialValues={initialValues} onSubmit={() => {}}>
          {({ setFieldValue }) => (
            <Form>
              <div className="row mb-3 align-items-center mt-4">
                <div className="col-12 col-md-6">
                  <Field
                    name="search"
                    component={InputField}
                    className="form-control"
                    placeholder={translate("Search here...")}
                    value={searchTerm}
                    onChange={(e) => {
                      const value = e?.target?.value ?? "";
                      setSearchTerm(value);
                      setFieldValue("search", value);
                    }}
                  />
                  <ErrorMessage
                    name="search"
                    component="div"
                    className="text-danger"
                  />
                </div>

                <div className="col-12 col-md-2 d-flex justify-content-md-end mt-2 mt-md-0">
                  <SaveButton
                    type="button"
                    text={translate("नविन जोडा")}
                    onClick={handleAddNew}
                  />
                </div>
              </div>
            </Form>
          )}
        </Formik>

        <div className="table-container mt-4">
          {loading ? (
            <div className="text-center mt-3">{translate("Loading...")}</div>
          ) : (
            <Table
              headers={headers}
              data={tableData}
              keyMapping={keyMapping}
              noDataMessage={translate("No data found")}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default FrmLicenseEntryList;