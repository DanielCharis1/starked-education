import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Send,
  DollarSign,
  Settings,
  ArrowUpRight,
  AlertCircle,
  Info,
  FileText,
  Building
} from 'lucide-react';

interface CreateProposalModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (proposal: any) => void;
  userVotingPower: number;
  proposalThreshold: number;
}

export const CreateProposalModal: React.FC<CreateProposalModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  userVotingPower,
  proposalThreshold
}) => {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    proposalType: 'TokenTransfer',
    typeData: {},
    metadata: {}
  });

  const proposalTypes = [
    {
      type: 'TokenTransfer',
      name: 'Token Transfer',
      description: 'Transfer tokens from treasury',
      icon: <DollarSign className="w-5 h-5" />,
      fields: [
        { name: 'token', label: 'Token Address', type: 'text', required: true },
        { name: 'to', label: 'Recipient Address', type: 'text', required: true },
        { name: 'amount', label: 'Amount', type: 'number', required: true },
      ]
    },
    {
      type: 'ParameterChange',
      name: 'Parameter Change',
      description: 'Update governance parameters',
      icon: <Settings className="w-5 h-5" />,
      fields: [
        { name: 'parameter', label: 'Parameter Name', type: 'text', required: true },
        { name: 'value', label: 'New Value', type: 'text', required: true },
      ]
    },
    {
      type: 'ContractUpgrade',
      name: 'Contract Upgrade',
      description: 'Upgrade smart contract',
      icon: <ArrowUpRight className="w-5 h-5" />,
      fields: [
        { name: 'newContract', label: 'New Contract Address', type: 'text', required: true },
      ]
    },
    {
      type: 'TreasuryWithdrawal',
      name: 'Treasury Withdrawal',
      description: 'Withdraw funds from treasury',
      icon: <Building className="w-5 h-5" />,
      fields: [
        { name: 'amount', label: 'Amount', type: 'number', required: true },
        { name: 'reason', label: 'Reason', type: 'textarea', required: true },
      ]
    },
    {
      type: 'Custom',
      name: 'Custom Action',
      description: 'Custom proposal action',
      icon: <FileText className="w-5 h-5" />,
      fields: [
        { name: 'actionHash', label: 'Action Hash', type: 'text', required: true },
      ]
    }
  ];

  const selectedProposalType = proposalTypes.find(p => p.type === formData.proposalType);

  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setFormData({
        title: '',
        description: '',
        proposalType: 'TokenTransfer',
        typeData: {},
        metadata: {}
      });
    }
  }, [isOpen]);

  const handleNext = () => {
    if (step < 3) {
      setStep(step + 1);
    }
  };

  const handlePrevious = () => {
    if (step > 1) {
      setStep(step - 1);
    }
  };

  const handleSubmit = async () => {
    if (userVotingPower < proposalThreshold) {
      alert(`Insufficient voting power. You need at least ${proposalThreshold} tokens to create a proposal.`);
      return;
    }

    setLoading(true);
    try {
      const proposal = {
        title: formData.title,
        description: formData.description,
        proposalType: {
          type: formData.proposalType,
          data: formData.typeData
        },
        metadata: formData.metadata
      };

      await onSubmit(proposal);
      onClose();
    } catch (error) {
      console.error('Failed to create proposal:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateTypeData = (field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      typeData: {
        ...prev.typeData,
        [field]: value
      }
    }));
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4"
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <div>
              <h2 className="text-xl font-semibold text-gray-900">Create Proposal</h2>
              <p className="text-sm text-gray-600 mt-1">
                Step {step} of 3: {step === 1 ? 'Basic Info' : step === 2 ? 'Proposal Details' : 'Review & Submit'}
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Progress Bar */}
          <div className="px-6 py-4 bg-gray-50">
            <div className="flex items-center space-x-2">
              {[1, 2, 3].map((s) => (
                <div
                  key={s}
                  className={`flex-1 h-2 rounded-full ${
                    s <= step ? 'bg-blue-600' : 'bg-gray-200'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Content */}
          <div className="p-6 overflow-y-auto max-h-[60vh]">
            {step === 1 && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-6"
              >
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Proposal Title
                  </label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter a clear, concise title"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Description
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    rows={4}
                    placeholder="Describe your proposal in detail"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Proposal Type
                  </label>
                  <div className="grid grid-cols-1 gap-3">
                    {proposalTypes.map((type) => (
                      <button
                        key={type.type}
                        onClick={() => setFormData(prev => ({ ...prev, proposalType: type.type }))}
                        className={`p-4 border rounded-lg text-left transition-colors ${
                          formData.proposalType === type.type
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <div className="flex items-center space-x-3">
                          <div className="text-blue-600">
                            {type.icon}
                          </div>
                          <div>
                            <h3 className="font-medium text-gray-900">{type.name}</h3>
                            <p className="text-sm text-gray-600">{type.description}</p>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {step === 2 && selectedProposalType && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-6"
              >
                <div>
                  <h3 className="text-lg font-medium text-gray-900 mb-4">
                    {selectedProposalType.name} Details
                  </h3>
                  
                  <div className="space-y-4">
                    {selectedProposalType.fields.map((field) => (
                      <div key={field.name}>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          {field.label} {field.required && <span className="text-red-500">*</span>}
                        </label>
                        {field.type === 'textarea' ? (
                          <textarea
                            value={formData.typeData[field.name] || ''}
                            onChange={(e) => updateTypeData(field.name, e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            rows={3}
                            placeholder={`Enter ${field.label.toLowerCase()}`}
                          />
                        ) : (
                          <input
                            type={field.type}
                            value={formData.typeData[field.name] || ''}
                            onChange={(e) => updateTypeData(field.name, field.type === 'number' ? Number(e.target.value) : e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder={`Enter ${field.label.toLowerCase()}`}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Additional Metadata (Optional)
                  </label>
                  <textarea
                    value={JSON.stringify(formData.metadata, null, 2)}
                    onChange={(e) => {
                      try {
                        const metadata = JSON.parse(e.target.value);
                        setFormData(prev => ({ ...prev, metadata }));
                      } catch (error) {
                        // Invalid JSON, ignore
                      }
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                    rows={4}
                    placeholder='{"key": "value"}'
                  />
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-6"
              >
                <div>
                  <h3 className="text-lg font-medium text-gray-900 mb-4">Review Proposal</h3>
                  
                  <div className="bg-gray-50 rounded-lg p-4 space-y-4">
                    <div>
                      <h4 className="font-medium text-gray-900">{formData.title}</h4>
                      <p className="text-gray-600 mt-1">{formData.description}</p>
                    </div>

                    <div>
                      <span className="inline-flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-700">
                        {selectedProposalType?.icon}
                        <span>{selectedProposalType?.name}</span>
                      </span>
                    </div>

                    {Object.keys(formData.typeData).length > 0 && (
                      <div>
                        <h5 className="font-medium text-gray-900 mb-2">Proposal Details:</h5>
                        <div className="bg-white rounded-lg p-3">
                          <pre className="text-sm text-gray-700">
                            {JSON.stringify(formData.typeData, null, 2)}
                          </pre>
                        </div>
                      </div>
                    )}

                    {Object.keys(formData.metadata).length > 0 && (
                      <div>
                        <h5 className="font-medium text-gray-900 mb-2">Metadata:</h5>
                        <div className="bg-white rounded-lg p-3">
                          <pre className="text-sm text-gray-700">
                            {JSON.stringify(formData.metadata, null, 2)}
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Voting Power Check */}
                <div className={`rounded-lg p-4 ${
                  userVotingPower >= proposalThreshold
                    ? 'bg-green-50 border border-green-200'
                    : 'bg-red-50 border border-red-200'
                }`}>
                  <div className="flex items-start space-x-3">
                    {userVotingPower >= proposalThreshold ? (
                      <CheckCircle className="w-5 h-5 text-green-600 mt-0.5" />
                    ) : (
                      <XCircle className="w-5 h-5 text-red-600 mt-0.5" />
                    )}
                    <div>
                      <h4 className={`font-medium ${
                        userVotingPower >= proposalThreshold ? 'text-green-900' : 'text-red-900'
                      }`}>
                        Voting Power Check
                      </h4>
                      <p className={`text-sm mt-1 ${
                        userVotingPower >= proposalThreshold ? 'text-green-700' : 'text-red-700'
                      }`}>
                        You have {userVotingPower.toLocaleString()} voting power.
                        {userVotingPower >= proposalThreshold
                          ? ' You can create this proposal.'
                          : ` You need at least ${proposalThreshold.toLocaleString()} tokens to create a proposal.`}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Info */}
                <div className="bg-blue-50 rounded-lg p-4">
                  <div className="flex items-start space-x-3">
                    <Info className="w-5 h-5 text-blue-600 mt-0.5" />
                    <div>
                      <h4 className="font-medium text-blue-900">Important Information</h4>
                      <ul className="text-sm text-blue-700 mt-2 space-y-1">
                        <li>• Once submitted, the proposal cannot be modified</li>
                        <li>• Voting will begin after the proposal is created</li>
                        <li>• You will need to pay a small gas fee for submission</li>
                        <li>• Make sure all information is accurate before submitting</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between p-6 border-t border-gray-200">
            <button
              onClick={handlePrevious}
              disabled={step === 1}
              className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg font-medium hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Previous
            </button>

            <div className="flex space-x-3">
              {step < 3 ? (
                <button
                  onClick={handleNext}
                  disabled={
                    (step === 1 && (!formData.title || !formData.description)) ||
                    (step === 2 && selectedProposalType?.fields.some(f => f.required && !formData.typeData[f.name]))
                  }
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              ) : (
                <button
                  onClick={handleSubmit}
                  disabled={loading || userVotingPower < proposalThreshold}
                  className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Submit Proposal</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
