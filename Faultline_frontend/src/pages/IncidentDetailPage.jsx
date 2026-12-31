import { ArrowLeft, BrainCircuit, FileText, GitBranch, Radio } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useProject } from "../context/useProject";
import { adaptIncident } from "../api/adapters";
import { getIncident, getIncidentCodeCandidates, getIncidentDiagnosisContext, getIncidentEvidence, updateIncidentEta } from "../api/endpoints";
import IncidentEvidencePanel from "../components/incidents/IncidentEvidencePanel";
import IncidentHeader from "../components/incidents/IncidentHeader";
import IncidentTechnicalReport from "../components/incidents/IncidentTechnicalReport";
import IncidentDiagnosisPanel from "../components/incidents/IncidentDiagnosisPanel";
import IncidentCodePanel from "../components/incidents/IncidentCodePanel";
import SlackTicketStatus from "../components/incidents/SlackTicketStatus";
import TopBar from "../components/layout/TopBar";
import { AsyncSection } from "../components/ui/AsyncState";
import { useApiResource } from "../hooks/useApiResource";
import { useIncidentReport, useIncidentSlackTicket } from "../hooks/useReporting";
import { primaryButton } from "../components/ui/styles";

export default function IncidentDetailPage() {
  const { id } = useParams();
  const { activeProject } = useProject();
  return <IncidentDetails key={id} id={id} clusterId={activeProject?.clusterId} />;
}

function IncidentDetails({ id, clusterId }) {
  const navigate = useNavigate();
  const [tab, setTab] = useState("evidence");
  const incidentQuery = useApiResource(({ signal }) => getIncident(id, { signal, clusterId }), [id], { enabled: Boolean(id) });
  const verifiedId = incidentQuery.data ? id : undefined;
  const evidenceQuery = useApiResource(({ signal }) => getIncidentEvidence(verifiedId, {}, { signal }), [verifiedId], { enabled: Boolean(verifiedId) });
  const diagnosisContextQuery = useApiResource(({ signal }) => getIncidentDiagnosisContext(incidentQuery.data?.clusterId, id, { signal }), [incidentQuery.data?.clusterId, id], { enabled: Boolean(incidentQuery.data?.clusterId && id) });
  const codeQuery = useApiResource(({ signal }) => getIncidentCodeCandidates(incidentQuery.data?.clusterId, id, { signal }), [incidentQuery.data?.clusterId, id], { enabled: Boolean(incidentQuery.data?.clusterId && id) });
  const reportQuery = useIncidentReport(verifiedId);
  const slackQuery = useIncidentSlackTicket(verifiedId);
  const incident = adaptIncident(incidentQuery.data);
  const diagnosisContext = diagnosisContextQuery.data;

  return <div className="flex flex-col flex-1">
    <TopBar inCluster breadcrumbs={["Incident Ledger", id ?? "Detail"]} />
    <main className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
      <button onClick={() => navigate('/ledger')} className="flex items-center gap-1.5 text-sm text-blue-600 hover:underline font-medium"><ArrowLeft size={14} /> Back to incident ledger</button>
      <AsyncSection {...incidentQuery} data={incident} onRetry={incidentQuery.refetch} loadingLabel="Loading incident…">
        {incident && <>
          <IncidentHeader incident={incident} report={reportQuery.data} />
          <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_300px] gap-5 items-start">
            <section className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="flex border-b border-gray-100 bg-gray-50/50">
                <Tab active={tab === 'evidence'} onClick={() => setTab('evidence')} icon={Radio}>Evidence</Tab>
                <Tab active={tab === 'diagnosis'} onClick={() => setTab('diagnosis')} icon={BrainCircuit}>Diagnosis</Tab>
                <Tab active={tab === 'code'} onClick={() => setTab('code')} icon={GitBranch}>Code candidates</Tab>
                <Tab active={tab === 'report'} onClick={() => setTab('report')} icon={FileText}>Technical report</Tab>
              </div>
              <div className="p-5">
                {tab === 'evidence' && <IncidentEvidencePanel query={evidenceQuery} incident={incident} />}
                {tab === 'diagnosis' && <IncidentDiagnosisPanel evidence={evidenceQuery.data} contextQuery={diagnosisContextQuery} context={diagnosisContext} />}
                {tab === 'code' && <IncidentCodePanel query={codeQuery} context={diagnosisContext} />}
                {tab === 'report' && <IncidentTechnicalReport query={reportQuery} incidentId={id} />}
              </div>
            </section>
            <aside className="space-y-4">
              {incident.status!=="RESOLVED"&&<RestorationEstimate key={incidentQuery.data?.estimatedRestorationAt||"unset"} incidentId={id} current={incidentQuery.data?.estimatedRestorationAt} onSaved={incidentQuery.refetch}/>}
              <SlackTicketStatus incidentId={id} query={slackQuery} />
              <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-4"><h2 className="text-sm font-bold text-gray-900 mb-3">Affected resources</h2>{incident.affectedAssets.length === 0 ? <p className="text-xs text-gray-500">No resources recorded.</p> : <ul className="space-y-2">{incident.affectedAssets.map((asset, index) => <li key={`${asset.name}-${index}`} className="border border-gray-100 bg-gray-50 rounded-lg px-3 py-2"><p className="text-sm font-semibold text-gray-800">{asset.name}</p><p className="text-[10px] uppercase text-gray-500">{asset.scope}{asset.namespace ? ` · ${asset.namespace}` : ''}</p></li>)}</ul>}</section>
            </aside>
          </div>
        </>}
      </AsyncSection>
    </main>
  </div>;
}

function RestorationEstimate({incidentId,current,onSaved}){
  const initial=current?new Date(new Date(current).getTime()-new Date(current).getTimezoneOffset()*60000).toISOString().slice(0,16):"";
  const[value,setValue]=useState(initial),[saving,setSaving]=useState(false),[message,setMessage]=useState(null);
  const save=async()=>{if(!value)return;setSaving(true);setMessage(null);try{await updateIncidentEta(incidentId,new Date(value).toISOString());setMessage({ok:true,text:"Restoration estimate saved; a WhatsApp update was queued."});await onSaved();}catch(error){setMessage({ok:false,text:error.message||"Could not save estimate."});}finally{setSaving(false);}};
  return <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"><h2 className="text-sm font-bold text-gray-900">Estimated restoration</h2><p className="mt-1 text-xs text-gray-500">A confirmed change sends an update to this cluster's matching WhatsApp recipients.</p><input type="datetime-local" aria-label="Estimated restoration time" value={value} min={new Date().toISOString().slice(0,16)} onChange={event=>setValue(event.target.value)} className="mt-3 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"/><button type="button" onClick={save} disabled={!value||saving} className={`${primaryButton} mt-2 w-full`}>{saving?"Saving…":"Save ETA"}</button>{message&&<p role={message.ok?"status":"alert"} className={`mt-2 text-xs ${message.ok?"text-green-700":"text-red-600"}`}>{message.text}</p>}</section>;
}

function Tab({ active, onClick, icon: Icon, children }) {
  return <button type="button" onClick={onClick} className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 ${active ? 'border-blue-600 text-blue-700 bg-white' : 'border-transparent text-gray-500'}`}><Icon size={14} />{children}</button>;
}
