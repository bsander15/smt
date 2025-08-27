import { ArrowPathIcon } from '@heroicons/react/20/solid';

export default function ErrorFallback({ error, resetErrorBoundary}) {
  return (
    <div className="mx-auto max-w-4xl py-32 sm:py-48 lg:py-56 px-6">
      <div className="hidden sm:mb-8 sm:flex sm:justify-center"></div>
      <div className="text-center">
        <h1 className="text-4xl font-bold tracking-tight text-white sm:text-6xl">
          Something Went Wrong
        </h1>
        <p className="mt-6 text-lg leading-8 text-gray-300">
          The application encountered an unexpected error. Details have been logged.
        </p>
        
        {/* Error Details */}
        {error && (
          <div className="mt-8 mx-auto max-w-2xl">
            <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-6 text-left">
              <h3 className="text-lg font-semibold text-red-400 mb-3">Error Details:</h3>
              <div className="space-y-2">
                <div>
                  <span className="text-gray-300 font-medium">Error:</span>
                  <span className="text-red-300 ml-2">{error.name}: {error.message}</span>
                </div>
                {error.stack && (
                  <div>
                    <span className="text-gray-300 font-medium">Stack Trace:</span>
                    <pre className="text-xs text-gray-400 mt-1 overflow-x-auto bg-gray-900/50 p-3 rounded border">
                      {error.stack}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        
        <div className="mt-8">
          <button
            type="button"
            className="inline-flex items-center gap-x-2 rounded-md bg-rf-orange px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-rf-orange-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rf-orange"
            onClick={resetErrorBoundary}
          >
            <ArrowPathIcon className="-ml-0.5 h-5 w-5" aria-hidden="true" />
            Reset Application
          </button>
        </div>
      </div>
    </div>
  );
}
