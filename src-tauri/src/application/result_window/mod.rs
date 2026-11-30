mod port;
mod runtime;

#[cfg(test)]
mod tests;

pub(crate) use port::{
    ResultWindowMode, ResultWindowNotifierPort, ResultWindowOcrIntent, ResultWindowOcrStatus,
    ResultWindowOpenRequest, ResultWindowOrigin, ResultWindowPayload, ResultWindowRequestId,
    ResultWindowWindowPort,
};
pub(crate) use runtime::ResultWindowRuntime;
